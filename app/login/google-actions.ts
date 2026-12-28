"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkoutReturn } from "@/lib/account-fields";
import { getAppOrigin, OAUTH_CALLBACK_PATH, OAUTH_RETURN_COOKIE } from "@/lib/oauth-flow";

type State = { error: string };

export async function startGoogleSignIn(
  _previous: State,
  formData: FormData
): Promise<State> {
  let destination: string;

  try {
    const origin = getAppOrigin();
    const redirectTo = new URL(OAUTH_CALLBACK_PATH, origin).href;
    const supabase = await createClient();

    // Supabase SSR stores the PKCE verifier in a cookie. The existing server
    // client must allow cookie writes during this server action.
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { prompt: "select_account" },
      },
    });

    if (error || !data.url) {
      console.error("Google sign-in start failed:", error?.code ?? "no-url");
      return { error: "Unable to start Google sign-in. Please try again." };
    }

    const cookieStore = await cookies();
    cookieStore.set(OAUTH_RETURN_COOKIE, checkoutReturn(formData.get("next")), {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https:"),
      path: OAUTH_CALLBACK_PATH,
      maxAge: 600,
    });

    destination = data.url;
  } catch {
    return { error: "Unable to start Google sign-in. Please try again." };
  }

  // Next.js redirect throws internally, so keep it outside the catch block.
  redirect(destination);
}
