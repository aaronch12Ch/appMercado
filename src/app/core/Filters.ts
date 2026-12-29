import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Filtros que se muestran u ocultan; la flecha indica cómo están. */
@Component({
  selector: 'app-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <details class="group rounded-2xl border border-line bg-white px-4">
      <summary class="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-leaf-700 [&::-webkit-details-marker]:hidden">
        {{ label() }}
        <svg class="size-6 transition-transform group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div class="pb-4">
        <ng-content />
      </div>
    </details>
  `,
})
export class Filters {
  readonly label = input('Filtros');
}
