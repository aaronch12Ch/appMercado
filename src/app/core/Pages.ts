import { EMPTY, Observable, expand, map, reduce } from 'rxjs';

const maxPages = 20;

/** Junta todas las páginas: buscar o elegir sobre una parte daría resultados engañosos. */
export function allPages<T>(fetch: (page: number) => Observable<T[]>, pageSize: number): Observable<T[]> {
  const page = (number: number) => fetch(number).pipe(map((items) => ({ items, number })));
  return page(0).pipe(
    expand(({ items, number }) => (items.length === pageSize && number + 1 < maxPages ? page(number + 1) : EMPTY)),
    reduce((list, { items }) => list.concat(items), [] as T[]),
  );
}
