import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/** Ventana aparte para formularios y avisos. Existe mientras está abierta, así que siempre empieza limpia. */
@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #box class="dialog" [attr.aria-label]="heading()" (cancel)="dismiss($event)" (close)="dismissed.emit()">
      <h2 class="font-display text-xl font-bold">{{ heading() }}</h2>
      <ng-content />
    </dialog>
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  /** La tecla Escape pide cerrar; quien la abrió decide. */
  readonly dismissed = output<void>();

  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  /** Abre la ventana al dibujarse y, al cerrarse, regresa el foco al botón que la abrió. */
  constructor() {
    const opener = inject(DOCUMENT).activeElement as HTMLElement | null;
    afterNextRender(() => {
      const dialog = this.box().nativeElement;
      // El entorno de pruebas no implementa showModal.
      if (dialog.showModal) {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    });
    // El foco regresa al botón que la abrió, cuando la ventana ya no está.
    inject(DestroyRef).onDestroy(() => queueMicrotask(() => opener?.isConnected && opener.focus()));
  }

  /**
   * Atiende la tecla Escape: avisa que se pidió cerrar.
   * @param event evento del navegador.
   */
  protected dismiss(event: Event): void {
    event.preventDefault();
    this.dismissed.emit();
  }
}
