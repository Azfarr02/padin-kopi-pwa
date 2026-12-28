"use client";

import { useActionState } from "react";
import { startGoogleSignIn } from "@/app/login/google-actions";
import { useLanguage } from "@/hooks/use-language";
import { accountText } from "@/lib/account-copy";
import { LoaderCircle } from "lucide-react";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.21 5.48-4.73 7.18l7.73 6c4.51-4.17 7.04-10.32 7.04-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.28-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function GoogleSignIn({ checkout = false }: { checkout?: boolean }) {
  const { language } = useLanguage();
  const t = (text: string) => accountText(language, text);
  const [state, action, pending] = useActionState(startGoogleSignIn, { error: "" });

  return (
    <div className="space-y-4">
      <form action={action}>
        <input type="hidden" name="next" value={checkout ? "/checkout" : "/account"} />
        <button
          type="submit"
          disabled={pending}
          className="relative flex min-h-12 w-full min-w-0 items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-3 py-3 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-[#f7f8f8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 motion-safe:active:scale-[0.97]"
          style={{ fontFamily: '"Google Sans", Arial, sans-serif' }}
        >
          <GoogleMark />
          {pending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          <span>{t(pending ? "Connecting to Google..." : "Continue with Google")}</span>
        </button>
        {state.error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(state.error)}</p>}
      </form>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
        <span>{t("or use email")}</span>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
