
export interface Product {
  id: string;
  name: string;
  description: string;
  priceInSen: number;
  available: boolean;
}

export const products: Product[] = [
  {
    id: "kopi-ais",
    name: "Kopi Ais",
    description: "Classic iced coffee.",
    priceInSen: 500,
    available: true,
  },
  {
    id: "kopi-susu",
    name: "Kopi Susu",
    description: "Coffee with creamy milk.",
    priceInSen: 600,
    available: true,
  },
  {
    id: "kopi-o",
    name: "Kopi O Ais",
    description: "Traditional iced black coffee.",
    priceInSen: 400,
    available: false,
  },
];

export function formatPrice(priceInSen: number): string {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(priceInSen / 100);
}
