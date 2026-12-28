import "server-only";
import { checkoutReturn, validateContact } from "@/lib/account-fields";

export const OAUTH_RETURN_COOKIE = "padin-oauth-return";
export const OAUTH_CALLBACK_PATH = "/auth/callback";

export function getAppOrigin(): string {
  const origin = new URL(process.env.APP_URL || "http://localhost:3000");

  const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if (
    (origin.protocol !== "https:" && !(local && origin.protocol === "http:")) ||
    origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash
  ) {
    throw new Error("Invalid APP_URL.");
  }

  return origin.origin;
}

export function oauthDestination(
  role: string,
  profile: { display_name: unknown; phone: unknown },
  intended: unknown
): string {
  if (role === "admin") return "/admin";
  if (role !== "customer") return "/login?google=failed";

  if (!validateContact(profile.display_name, profile.phone)) return "/account";
  return checkoutReturn(intended);
}
