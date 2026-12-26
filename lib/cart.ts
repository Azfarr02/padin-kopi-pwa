
import type { Product } from "./menu";

export interface DrinkPreferences {
  lessIce: boolean;
  lessSweet: boolean;
}

export interface CartItem {
  id: string;
  product: Product;
  preferences: DrinkPreferences;
  quantity: number;
}

export function getCartItemId(
  productId: string,
  preferences: DrinkPreferences
): string {
  return `${productId}-${preferences.lessIce}-${preferences.lessSweet}`;
}

export function addCartItem(
  cart: CartItem[],
  product: Product,
  preferences: DrinkPreferences
): CartItem[] {
  const id = getCartItemId(product.id, preferences);

  const existingItem = cart.find((item) => item.id === id);

  if (existingItem) {
    return cart.map((item) =>
      item.id === id
        ? { ...item, quantity: item.quantity + 1 }
        : item
    );
  }

  return [
    ...cart,
    {
      id,
      product,
      preferences,
      quantity: 1,
    },
  ];
}

export function updateQuantity(
  cart: CartItem[],
  id: string,
  change: number
): CartItem[] {
  return cart
    .map((item) =>
      item.id === id
        ? { ...item, quantity: item.quantity + change }
        : item
    )
    .filter((item) => item.quantity > 0);
}

export function calculateTotal(cart: CartItem[]): number {
  return cart.reduce(
    (total, item) =>
      total + item.product.priceInSen * item.quantity,
    0
  );
}
export function reconcileCart(
  value: string,
  products: Product[]
): CartItem[] {
  try {
    const stored = JSON.parse(value);

    if (!Array.isArray(stored)) return [];

    const productMap = new Map(
      products.map((product) => [
        product.id,
        product,
      ])
    );

    return stored.flatMap((item) => {
      if (
        !item ||
        typeof item.product?.id !== "string" ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        typeof item.preferences?.lessIce !== "boolean" ||
        typeof item.preferences?.lessSweet !== "boolean"
      ) {
        return [];
      }

      let product = productMap.get(item.product.id);

      if (!product) {
        const previous = item.product;

        if (
          typeof previous.name !== "string" ||
          typeof previous.description !== "string" ||
          !Number.isSafeInteger(previous.priceInSen) ||
          previous.priceInSen <= 0
        ) {
          return [];
        }

        product = {
          id: previous.id,
          name: previous.name,
          description: previous.description,
          priceInSen: previous.priceInSen,
          available: false,
        };
      }

      return [
        {
          id: getCartItemId(
            product.id,
            item.preferences
          ),
          product,
          preferences: item.preferences,
          quantity: item.quantity,
        },
      ];
    });
  } catch {
    return [];
  }
}