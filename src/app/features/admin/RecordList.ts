import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminApi } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { fadingMessage } from '../../core/FadingMessage';
import { Coordinates } from '../../core/MapView';
import { PlacePicker } from '../../core/PlacePicker';

export interface Field {
  name: string;
  label: string;
  /** 'location' guarda latitude y longitude, marcando un mapa. */
  type: 'text' | 'number' | 'select' | 'image' | 'images' | 'location';
  optional?: boolean;
  /** Cuántas fotos admite un campo 'images'. */
  max?: number;
  options?: { value: string | number; label: string }[];
}

export interface Entry {
  id: number;
}

export type Values = Record<string, string | number | string[] | null>;

const maxImage = 5 * 1024 * 1024;

/** Alta, cambio y baja de un tipo de registro: zonas, mercados, locales, categorías y productos. */
@Component({
  selector: 'app-record-list',
  imports: [Dialog, PlacePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './RecordList.html',
})
export class RecordList<T extends Entry> {
  private readonly api = inject(AdminApi);

  readonly heading = input.required<string>();
  readonly fields = input.required<Field[]>();
  readonly items = input.required<T[]>();
  readonly describe = input.required<(item: T) => string>();
  readonly save = input.required<(item: T | null, values: Values) => Observable<unknown>>();
  readonly remove = input.required<(item: T) => Observable<unknown>>();
  readonly changed = output<void>();

  /** El formulario abierto: sin elemento es un alta; nulo si no hay ninguno. */
  protected readonly form = signal<{ item: T | null } | null>(null);
  protected readonly removing = signal<number | null>(null);
  protected readonly point = signal<Coordinates | null>(null);
  /** La dirección ya guardada sirve para empezar la búsqueda. */
  protected readonly address = computed(() => (this.form()?.item as { address?: string } | null | undefined)?.address ?? '');
  protected readonly images = signal<Record<string, string>>({});
  protected readonly sending = signal(false);
  protected readonly galleries = signal<Record<string, string[]>>({});
  /** Nombre del campo cuya foto se está subiendo. */
  protected readonly uploading = signal('');
  protected readonly problem = signal('');
  protected readonly notice = fadingMessage();
  /**
   * @param field campo del formulario.
   * @returns el valor actual de ese campo en el registro que se edita.
   */
  protected value(field: Field): string {
    const item = this.form()?.item as Record<string, unknown> | null | undefined;
    return String(item?.[field.name] ?? '');
  }

  /**
   * Abre el formulario.
   * @param item registro a editar, o null para agregar uno.
   */
  protected edit(item: T | null): void {
    const current = (item ?? {}) as Record<string, unknown>;
    this.images.set(
      Object.fromEntries(
        this.fields()
          .filter((field) => field.type === 'image')
          .map((field) => [field.name, String(current[field.name] ?? '')]),
      ),
    );
    this.galleries.set(
      Object.fromEntries(
        this.fields()
          .filter((field) => field.type === 'images')
          .map((field) => [field.name, [...((current[field.name] as string[] | undefined) ?? [])]]),
      ),
    );
    const { latitude, longitude } = current as { latitude?: number | null; longitude?: number | null };
    this.point.set(latitude != null && longitude != null ? { latitude, longitude } : null);
    this.problem.set('');
    this.notice.set('');
    this.form.set({ item });
  }

  /** Cierra el formulario. */
  protected close(): void {
    this.problem.set('');
    this.form.set(null);
  }

  /**
   * Sube la foto elegida (máximo 5 MB).
   * @param field campo de foto.
   * @param input selector de archivo.
   */
  protected upload(field: Field, input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > maxImage) {
      this.problem.set('La foto no puede pesar más de 5 MB.');
      return;
    }
    this.sending.set(true);
    this.uploading.set(field.name);
    this.problem.set('');
    this.api.upload(file).subscribe({
      next: (url) => {
        if (field.type === 'images') {
          this.galleries.update((all) => ({ ...all, [field.name]: [...(all[field.name] ?? []), url] }));
          // Así se puede volver a elegir el mismo archivo después de quitarlo.
          input.value = '';
        } else {
          this.images.update((images) => ({ ...images, [field.name]: url }));
        }
        this.sending.set(false);
        this.uploading.set('');
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Quita la foto de un campo.
   * @param field campo de foto.
   */
  protected clearImage(field: Field): void {
    this.images.update((images) => ({ ...images, [field.name]: '' }));
  }

  /**
   * @param field campo de galería.
   * @returns las direcciones de sus fotos.
   */
  protected photosOf(field: Field): string[] {
    return this.galleries()[field.name] ?? [];
  }

  /**
   * Quita una foto de la galería.
   * @param field campo de galería.
   * @param index posición de la foto.
   */
  protected removePhoto(field: Field, index: number): void {
    this.galleries.update((all) => ({ ...all, [field.name]: all[field.name].filter((_, at) => at !== index) }));
  }

  /**
   * Lee y valida el formulario y guarda el registro.
   * @param event envío del formulario.
   */
  protected submit(event: Event): void {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const values: Values = {};
    for (const field of this.fields()) {
      if (field.type === 'location') {
        values['latitude'] = this.point()?.latitude ?? null;
        values['longitude'] = this.point()?.longitude ?? null;
        continue;
      }
      if (field.type === 'images') {
        values[field.name] = this.galleries()[field.name] ?? [];
        continue;
      }
      const raw = field.type === 'image' ? (this.images()[field.name] ?? '') : String(data.get(field.name) ?? '').trim();
      if (!raw && !field.optional) {
        this.problem.set(`Falta: ${field.label.toLowerCase()}.`);
        return;
      }
      const numeric = field.type === 'number' || (field.type === 'select' && typeof field.options?.[0]?.value === 'number');
      values[field.name] = raw ? (numeric ? Number(raw) : raw) : null;
    }
    this.run(this.save()(this.form()?.item ?? null, values), 'Guardado.');
  }

  /**
   * Borra el registro confirmado.
   * @param item registro.
   */
  protected confirmRemove(item: T): void {
    this.run(this.remove()(item), 'Eliminado.');
  }

  /**
   * Guarda o borra y, al terminar bien, cierra, avisa y notifica el cambio.
   * @param request petición a ejecutar.
   * @param done mensaje de éxito.
   */
  private run(request: Observable<unknown>, done: string): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.removing.set(null);
        this.form.set(null);
        this.notice.set(done);
        this.changed.emit();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Muestra el error y libera el formulario.
   * @param error lo que falló.
   */
  private fail(error: unknown): void {
    this.sending.set(false);
    this.uploading.set('');
    this.removing.set(null);
    this.problem.set(errorMessage(error));
  }
}
