/**
 * Anima un punto que viaja del botón al carrito, si la persona acepta animaciones.
 * Un punto que viaja del botón al carrito. Sin animaciones si la persona pidió menos movimiento.
 * @param from botón desde el que sale.
 */
export function flyToCart(from: Element): void {
  const page = from.ownerDocument;
  const target = page.getElementById('cart-link');
  const calm = page.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!target || calm || !target.animate) {
    return;
  }
  const start = from.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const dot = page.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.className = 'fly-dot';
  page.body.appendChild(dot);
  const at = (box: DOMRect, scale: number) =>
    `translate(${box.left + box.width / 2 - 10}px, ${box.top + box.height / 2 - 10}px) scale(${scale})`;
  const flight = dot.animate([{ transform: at(start, 1) }, { transform: at(end, 0.5) }], {
    duration: 600,
    easing: 'cubic-bezier(0.5, -0.3, 0.7, 1)',
  });
  flight.onfinish = () => dot.remove();
}
