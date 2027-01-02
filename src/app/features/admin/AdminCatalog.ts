import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { AdminApi } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Category, Product, ShopApi } from '../../core/ShopApi';
import { Field, RecordList, Values } from './RecordList';

@Component({
  selector: 'app-admin-catalog',
  imports: [RecordList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem()) {
      <p class="alert" role="alert">{{ problem() }}</p>
    }
    <app-record-list
      heading="Categorías"
      [fields]="categoryFields"
      [items]="categories()"
      [describe]="describeCategory"
      [save]="saveCategory"
      [remove]="removeCategory"
      (changed)="load()"
    />
    <app-record-list
      heading="Productos"
      [fields]="productFields()"
      [items]="products()"
      [describe]="describeProduct"
      [save]="saveProduct"
      [remove]="removeProduct"
      (changed)="load()"
    />
  `,
})
export class AdminCatalog {
  private readonly api = inject(AdminApi);
  private readonly shop = inject(ShopApi);

  protected readonly categories = signal<Category[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly problem = signal('');

  protected readonly categoryFields: Field[] = [{ name: 'name', label: 'Nombre', type: 'text' }];
  protected readonly productFields = computed<Field[]>(() => [
    {
      name: 'categoryId',
      label: 'Categoría',
      type: 'select',
      options: this.categories().map((category) => ({ value: category.id, label: category.name })),
    },
    { name: 'name', label: 'Nombre', type: 'text' },
    {
      name: 'unit',
      label: 'Se vende por',
      type: 'select',
      options: [
        { value: 'KILOGRAM', label: 'Kilo' },
        { value: 'PIECE', label: 'Pieza' },
      ],
    },
    { name: 'imageUrl', label: 'Foto', type: 'image', optional: true },
  ]);

  protected readonly describeCategory = (category: Category) => category.name;
  protected readonly describeProduct = (product: Product) =>
    `${product.name} · por ${product.unit === 'KILOGRAM' ? 'kilo' : 'pieza'}`;

  protected readonly saveCategory = (category: Category | null, values: Values) =>
    this.api.save('categories', category?.id ?? null, values);
  protected readonly removeCategory = (category: Category) => this.api.remove('categories', category.id);
  protected readonly saveProduct = (product: Product | null, values: Values) =>
    this.api.save('products', product?.id ?? null, values);
  protected readonly removeProduct = (product: Product) => this.api.remove('products', product.id);

  /** Carga categorías y productos. */
  constructor() {
    this.load();
  }

  /** Vuelve a pedir categorías y productos. */
  protected load(): void {
    forkJoin({ categories: this.shop.categories(), products: this.shop.products() }).subscribe({
      next: ({ categories, products }) => {
        this.categories.set(categories);
        this.products.set(products);
        this.problem.set('');
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }
}
