import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface MapMarker extends Coordinates {
  label: string;
  kind: 'destination' | 'courier';
}

const tiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
/** Ciudad de México: ahí están los mercados con los que se empieza. */
const city: [number, number] = [19.39, -99.1];
const colors: Record<MapMarker['kind'], string> = { destination: 'bg-chile-700', courier: 'bg-leaf-700' };

@Component({
  selector: 'app-map-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #canvas class="isolate h-64 rounded-2xl border border-line" role="region" [attr.aria-label]="label()"></div>
    @if (failed()) {
      <p class="help" role="status">No pudimos cargar el mapa.</p>
    } @else if (markers().length > 0) {
      <ul class="help flex flex-wrap gap-x-4">
        @for (marker of markers(); track marker.kind) {
          <li class="flex items-center gap-1">
            <span class="size-3 rounded-full" [class]="color(marker)"></span>{{ marker.label }}
          </li>
        }
      </ul>
    }
  `,
})
export class MapView {
  readonly label = input.required<string>();
  readonly markers = input<MapMarker[]>([]);
  readonly pickable = input(false);
  readonly picked = output<Coordinates>();

  protected readonly failed = signal(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly ready = signal<{ library: typeof Leaflet; map: Leaflet.Map; layer: Leaflet.LayerGroup } | null>(null);
  private destroyed = false;

  /** Crea el mapa en el navegador y lo redibuja cuando cambian los marcadores. */
  constructor() {
    // Leaflet usa window: se carga solo en el navegador, nunca al renderizar en el servidor.
    afterNextRender(() => void this.create());
    effect(() => this.draw(this.markers()));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.ready()?.map.remove();
    });
  }

  /**
   * @param marker marcador.
   * @returns la clase de color según su tipo.
   */
  protected color(marker: MapMarker): string {
    return colors[marker.kind];
  }

  /** Carga Leaflet y monta el mapa; si falla, lo marca como no disponible. */
  private async create(): Promise<void> {
    try {
      const loaded = await import('leaflet');
      if (this.destroyed) {
        return;
      }
      const library = (loaded as { default?: typeof Leaflet }).default ?? loaded;
      const map = library.map(this.canvas().nativeElement, { center: city, zoom: 11, zoomControl: false });
      library.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
      library.tileLayer(tiles, { maxZoom: 19, attribution }).addTo(map);
      map.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (this.pickable()) {
          const { lat, lng } = event.latlng.wrap();
          this.picked.emit({ latitude: lat, longitude: lng });
        }
      });
      this.ready.set({ library, map, layer: library.layerGroup().addTo(map) });
    } catch {
      this.failed.set(true);
    }
  }

  /**
   * Redibuja los marcadores y ajusta la vista solo si hace falta.
   * @param markers puntos a mostrar.
   */
  private draw(markers: MapMarker[]): void {
    const ready = this.ready();
    if (!ready) {
      return;
    }
    const { library, map, layer } = ready;
    layer.clearLayers();
    for (const marker of markers) {
      const icon = library.divIcon({
        className: `rounded-full border-2 border-white shadow ${colors[marker.kind]}`,
        iconSize: [18, 18],
      });
      library.marker([marker.latitude, marker.longitude], { icon, title: marker.label, alt: marker.label }).addTo(layer);
    }
    if (markers.length === 0) {
      return;
    }
    const bounds = library.latLngBounds(markers.map((marker) => [marker.latitude, marker.longitude]));
    // Solo se mueve el mapa si hace falta, para no pelear con quien lo está explorando.
    if (map.getZoom() < 12 || !map.getBounds().contains(bounds)) {
      map.fitBounds(bounds, { maxZoom: 16, padding: [24, 24] });
    }
  }
}
