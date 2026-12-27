export const drinkNames = {
  "kopi-ais": "Kopi Ais",
  "teh-ais": "Teh Ais",
  "green-tea": "Green Tea",
  coklat: "Coklat",
} as const;

export type DrinkKey = keyof typeof drinkNames;
export type Packaging = "plastic" | "cup";
export type Variation =
  | "normal"
  | "chocolate-drizzle"
  | "caramel-drizzle"
  | "cheese-bakar";

export interface Product {
  id: string;
  name: string;
  description: string;
  descriptionMs?: string;
  priceInSen: number;
  available: boolean;
  drinkKey?: DrinkKey;
  packaging?: Packaging;
  variation?: Variation;
  imagePath?: string;

}

export function formatPrice(priceInSen: number): string {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(priceInSen / 100);
}


export interface ProductGroup {
  id: string;
  name: string;
  products: Product[];
}

export function groupProducts(products: Product[]): ProductGroup[] {
  const groups = new Map<string, ProductGroup>();

  for (const product of products) {
    const key = product.drinkKey
      ? "drink:" + product.drinkKey
      : "product:" + product.id;
    const existing = groups.get(key);

    if (existing) {
      existing.products.push(product);
    } else {
      groups.set(key, {
        id: key,
        name: product.drinkKey ? drinkNames[product.drinkKey] : product.name,
        products: [product],
      });
    }
  }

  return [...groups.values()];
}
