export function checkoutReturn(value: unknown): string {
  // Only the known internal destination is accepted, never arbitrary URLs.
  return value === "/checkout" ? "/checkout" : "/account";
}

export function validateContact(name: unknown, phone: unknown) {
  if (typeof name !== "string" || typeof phone !== "string") return null;
  const displayName = name.trim();
  const normalizedPhone = phone.replace(/[\s-]/g, "");
  if (
    displayName.length < 2 || displayName.length > 100 ||
    !/^\+?[0-9]{8,15}$/.test(normalizedPhone)
  ) return null;
  return { displayName, phone: normalizedPhone };
}
