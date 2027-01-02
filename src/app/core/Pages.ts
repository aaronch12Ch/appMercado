import { EMPTY, Observable, expand, map, reduce } from 'rxjs';

const maxPages = 20;

/**
 * Junta todas las páginas de una consulta (hasta 20).
 * Junta todas las páginas: buscar o elegir sobre una parte daría resultados engañosos.
 * @param fetch función que pide una página.
 * @param pageSize tamaño de página; una página incompleta es la última.
 * @returns la lista completa.
 */
export function allPages<T>(fetch: (page: number) => Observable<T[]>, pageSize: number): Observable<T[]> {
  const page = (number: number) => fetch(number).pipe(map((items) => ({ items, number })));
  return page(0).pipe(
    expand(({ items, number }) => (items.length === pageSize && number + 1 < maxPages ? page(number + 1) : EMPTY)),
    reduce((list, { items }) => list.concat(items), [] as T[]),
  );
}
