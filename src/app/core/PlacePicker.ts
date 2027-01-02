import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { Coordinates, MapMarker, MapView } from './MapView';
import { Place, coordinatesIn, searchPlaces } from './PlaceSearch';

/** Elegir un punto: buscándolo, con la ubicación del equipo o tocando el mapa. */
@Component({
  selector: 'app-place-picker',
  imports: [MapView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex gap-2">
      <input
        #search
        class="field min-w-0"
        type="search"
        enterkeyhint="search"
        aria-label="Buscar dirección"
        placeholder="Calle, colonia o nombre"
        [value]="initial()"
        (keydown.enter)="$event.preventDefault(); find(search.value)"
      />
      <button type="button" class="button shrink-0" [disabled]="busy()" (click)="find(search.value)">Buscar</button>
    </div>
    <div aria-live="polite">
      @if (busy()) {
        <p class="help">Buscando…</p>
      }
      @if (problem()) {
        <p class="error-text mt-2">{{ problem() }}</p>
      }
      @if (results().length > 0) {
        <ul class="mt-2 divide-y divide-line rounded-xl border border-line">
          @for (result of results(); track $index) {
            <li>
              <button type="button" class="min-h-11 w-full px-3 py-2 text-left text-sm" (click)="choose(result)">
                {{ result.name }}
              </button>
            </li>
          }
        </ul>
      }
    </div>
    <button type="button" class="link my-2" (click)="locate()">Usar mi ubicación</button>
    <app-map-view [label]="label()" [markers]="markers()" [pickable]="true" (picked)="point.set($event)" />
  `,
})
export class PlacePicker {
  private readonly view = inject(DOCUMENT).defaultView;

  readonly label = input.required<string>();
  readonly initial = input('');
  readonly point = model<Coordinates | null>(null);

  protected readonly results = signal<Place[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly markers = computed<MapMarker[]>(() => {
    const point = this.point();
    return point ? [{ ...point, kind: 'destination', label: 'Mercado' }] : [];
  });

  /**
   * Busca un lugar, o usa las coordenadas si se pegaron.
   * @param text dirección o coordenadas escritas.
   */
  protected async find(text: string): Promise<void> {
    this.results.set([]);
    this.problem.set('');
    const pasted = coordinatesIn(text);
    if (pasted) {
      this.point.set(pasted);
      return;
    }
    if (!text.trim() || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      const found = await searchPlaces(text.trim());
      this.results.set(found);
      if (found.length === 0) {
        this.problem.set('No lo encontramos. Prueba con la calle y la colonia, o pega las coordenadas de Google Maps.');
      }
    } catch {
      this.problem.set('No pudimos buscar. Toca el mapa o intenta en un momento.');
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Elige uno de los resultados.
   * @param place lugar elegido.
   */
  protected choose({ latitude, longitude }: Place): void {
    this.point.set({ latitude, longitude });
    this.results.set([]);
  }

  /** Usa la ubicación actual del equipo. */
  protected locate(): void {
    this.problem.set('');
    const failed = () => this.problem.set('No pudimos leer tu ubicación. Búscala o toca el mapa.');
    const geolocation = this.view?.navigator.geolocation;
    if (!geolocation) {
      failed();
      return;
    }
    geolocation.getCurrentPosition(
      ({ coords }) => this.point.set({ latitude: coords.latitude, longitude: coords.longitude }),
      failed,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }
}
