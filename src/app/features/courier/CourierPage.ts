import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Availability, AvailableOrder, Delivery, DeliveryApi } from '../../core/DeliveryApi';
import { MapMarker, MapView } from '../../core/MapView';
import { poll } from '../../core/Poll';
import { Session } from '../../core/Session';
import { ShopApi, Zone } from '../../core/ShopApi';

const shareEvery = 20_000;

@Component({
  selector: 'app-courier-page',
  imports: [CurrencyPipe, MapView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './CourierPage.html',
})
export class CourierPage {
  private readonly api = inject(DeliveryApi);
  private readonly shop = inject(ShopApi);
  private readonly session = inject(Session);
  private readonly view = inject(DOCUMENT).defaultView;

  protected readonly loaded = signal(false);
  protected readonly zones = signal<Zone[]>([]);
  protected readonly availability = signal<Availability>({ available: false, zoneId: null });
  protected readonly delivery = signal<Delivery | null>(null);
  protected readonly offers = signal<AvailableOrder[]>([]);
  protected readonly delivered = signal<Delivery | null>(null);
  protected readonly sharing = signal(false);
  protected readonly sending = signal(false);
  protected readonly confirming = signal(false);
  protected readonly problem = signal('');
  protected readonly markers = computed<MapMarker[]>(() => {
    const delivery = this.delivery();
    return delivery?.latitude != null && delivery.longitude != null
      ? [{ kind: 'destination', label: 'Entrega', latitude: delivery.latitude, longitude: delivery.longitude }]
      : [];
  });
  private timer: ReturnType<typeof setInterval> | undefined;

  /** Carga la pantalla, la mantiene al día y detiene la sesión mientras se lleva un pedido. */
  constructor() {
    this.load();
    effect(() => {
      if (this.loaded()) {
        const carrying = this.delivery() !== null;
        untracked(() => this.session.hold(carrying));
      }
    });
    poll(() => this.refresh());
    inject(DestroyRef).onDestroy(() => this.stopSharing());
  }

  /** Pide zonas y disponibilidad. */
  protected load(): void {
    this.problem.set('');
    forkJoin({ zones: this.shop.zones(), availability: this.api.availability() }).subscribe({
      next: ({ zones, availability }) => {
        this.zones.set(zones);
        this.availability.set(availability);
        this.loadCurrent();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Cambia si el repartidor está disponible.
   * @param available disponible o no.
   * @param zone id de la zona elegida, o vacío.
   */
  protected setAvailable(available: boolean, zone: string): void {
    const zoneId = zone ? Number(zone) : null;
    if (available && zoneId === null) {
      this.problem.set('Elige una zona.');
      return;
    }
    this.run(this.api.setAvailability({ available, zoneId }), (saved) => {
      this.availability.set(saved);
      this.offers.set([]);
      this.refresh();
    });
  }

  /**
   * Enlace que abre la ruta en Google Maps; no necesita clave.
   * @param destination dirección a la que se va.
   * @returns el enlace de la ruta en Google Maps.
   */
  protected route(destination: string): string {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  }

  /**
   * Toma un pedido.
   * @param orderId id del pedido.
   */
  protected take(orderId: number): void {
    this.delivered.set(null);
    this.run(this.api.take(orderId), (delivery) => this.delivery.set(delivery));
  }

  /**
   * Suelta un pedido.
   * @param orderId id del pedido.
   */
  protected release(orderId: number): void {
    this.run(this.api.release(orderId), () => {
      this.delivery.set(null);
      this.refresh();
    });
  }

  /**
   * Marca el pedido como recogido.
   * @param orderId id del pedido.
   */
  protected pickUp(orderId: number): void {
    this.run(this.api.pickUp(orderId), (delivery) => this.delivery.set(delivery));
  }

  /**
   * Termina la entrega con el código del cliente.
   * @param event envío del formulario.
   * @param orderId id del pedido.
   * @param code código de 4 dígitos.
   */
  protected complete(event: Event, orderId: number, code: string): void {
    event.preventDefault();
    if (!/^[0-9]{4}$/.test(code)) {
      this.problem.set('El código tiene 4 dígitos.');
      return;
    }
    this.run(this.api.complete(orderId, code), (delivery) => {
      this.stopSharing();
      this.delivered.set(delivery);
      this.delivery.set(null);
      this.refresh();
    });
  }

  /**
   * Empieza a mandar la ubicación cada 20 segundos.
   * La ubicación solo se envía cuando el repartidor lo pide y mientras lleva un pedido.
   * @param orderId id del pedido.
   */
  protected share(orderId: number): void {
    if (!this.view?.navigator.geolocation) {
      this.problem.set('Este equipo no puede compartir la ubicación.');
      return;
    }
    const send = () =>
      this.view!.navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (this.sharing()) {
            this.api.move(orderId, coords.latitude, coords.longitude).subscribe({
              error: (error: unknown) => {
                // El pedido ya terminó o se canceló.
                if (error instanceof HttpErrorResponse && (error.status === 404 || error.status === 409)) {
                  this.stopSharing();
                  this.loadCurrent();
                }
              },
            });
          }
        },
        () => {
          this.stopSharing();
          this.problem.set('No pudimos leer tu ubicación. Revisa el permiso del navegador.');
        },
        { enableHighAccuracy: true, timeout: 10_000 },
      );
    this.stopSharing();
    this.sharing.set(true);
    this.timer = setInterval(send, shareEvery);
    send();
  }

  /** Deja de mandar la ubicación. */
  protected stopSharing(): void {
    clearInterval(this.timer);
    this.sharing.set(false);
  }

  /** Actualiza la entrega en curso o los pedidos disponibles. */
  private refresh(): void {
    if (!this.loaded() || this.sending()) {
      return;
    }
    if (this.delivery()) {
      this.loadCurrent();
    } else if (this.availability().available) {
      this.api.available().subscribe({
        next: (offers) => this.offers.set(offers),
        error: (error: unknown) => this.fail(error),
      });
    }
  }

  /** Pide la entrega en curso; si ya no existe, la quita de la pantalla. */
  private loadCurrent(): void {
    this.api.current().subscribe({
      next: (delivery) => {
        this.delivery.set(delivery);
        this.loaded.set(true);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          // Si había uno, lo cancelaron.
          if (this.delivery()) {
            this.stopSharing();
            this.problem.set('El pedido que llevabas ya no está activo.');
          }
          this.delivery.set(null);
          this.loaded.set(true);
          this.refresh();
        } else {
          this.fail(error);
        }
      },
    });
  }

  /**
   * Ejecuta una acción bloqueando los botones.
   * @param request petición.
   * @param done qué hacer con el resultado.
   */
  private run<T>(request: Observable<T>, done: (value: T) => void): void {
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: (value) => {
        this.sending.set(false);
        this.confirming.set(false);
        done(value);
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.confirming.set(false);
        this.fail(error);
        this.refresh();
      },
    });
  }

  /**
   * Muestra el error.
   * @param error lo que falló.
   */
  private fail(error: unknown): void {
    this.problem.set(errorMessage(error));
  }
}
