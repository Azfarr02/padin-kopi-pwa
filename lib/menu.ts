export interface Product {
  id: string;
  name: string;
  description: string;
  descriptionMs?: string;
  priceInSen: number;
  available: boolean;
}

export function formatPrice(priceInSen: number): string {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(priceInSen / 100);
}
