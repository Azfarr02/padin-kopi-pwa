import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getAppOrigin,
  OAUTH_CALLBACK_PATH,
  OAUTH_RETURN_COOKIE,
  oauthDestination,
} from "@/lib/oauth-flow";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  let origin: string;

  try {
    origin = getAppOrigin();
  } catch {
    return NextResponse.json({ error: "Sign-in configuration is invalid." }, {
      status: 503, headers: { "Cache-Control": "private, no-store" },
    });
  }

  const cookieStore = await cookies();
  const intended = cookieStore.get(OAUTH_RETURN_COOKIE)?.value;
  // Consume the return cookie even on failure; no arbitrary query redirects.
  cookieStore.set(OAUTH_RETURN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: OAUTH_CALLBACK_PATH,
    maxAge: 0,
  });

  let destination = "/login?google=failed";

  if (!params.has("error") && code && code.length <= 4096) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);

      if (error || !data.user) {
        console.error("Google OAuth callback failed:", error?.code ?? "no-user");
      } else {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role,display_name,phone")
          .eq("id", data.user.id)
          .single();

        if (profileError || !profile || !["admin", "customer"].includes(profile.role)) {
          // The protected profile is the role authority, not Google metadata.
          console.error("OAuth account profile unavailable:", profileError?.code ?? "invalid-profile");
          await supabase.auth.signOut({ scope: "local" });
        } else {
          destination = oauthDestination(profile.role, profile, intended);
        }
      }
    } catch {
      console.error("Google OAuth processing failed.");
    }
  }

  const response = NextResponse.redirect(new URL(destination, origin));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
