"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { AuthScreen, InlineAlert } from "@/components/auth/auth-card-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function GoogleMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[18px] shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

// `useSearchParams` opts the component out of static prerendering
// unless it sits under a Suspense boundary. We split the form into
// a child component so the outer page can prerender the chrome
// (background, split frame) while the form hydrates with the query
// string on the client.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const searchParams = useSearchParams();
  // Forwarded from `/join/<token>` when the visitor already has an
  // account. After a successful sign-in we send them to the join
  // page to accept rather than to /dashboard.
  const inviteToken = searchParams.get("invite");
  const t = useTranslations("LoginPage");
  // Set by /auth/callback when an emailed link (confirmation, password
  // reset) could not be turned into a session — see src/lib/auth/callback.ts.
  const linkError = searchParams.get("error");
  const linkErrorMessage =
    linkError === "link_expired"
      ? t("linkExpired")
      : linkError === "link_invalid"
        ? t("linkInvalid")
        : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const next = inviteToken
        ? `/join/${encodeURIComponent(inviteToken)}`
        : "/dashboard";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) {
        const msg = error.message.toLowerCase();
        setError(
          msg.includes("provider") && msg.includes("not enabled")
            ? t("googleUnavailable")
            : error.message,
        );
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("googleUnavailable"));
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      // Full-page navigation (not router.push) so the browser issues a
      // fresh top-level request that carries the just-written Supabase
      // auth cookies to the middleware gating /dashboard. A soft
      // client-side navigation can reach the protected route before the
      // server observes the new session, so the middleware bounces it
      // back to /login — which looks like the page "just refreshing"
      // instead of signing in (issue #365). Mirrors the deliberate full
      // reload the invite-accept flow already uses in join/[token].
      const destination = inviteToken
        ? `/join/${encodeURIComponent(inviteToken)}`
        : "/dashboard";
      window.location.href = destination;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
      setLoading(false);
    }
  };

  return (
    <AuthScreen>
      <div>
        <h1 className="text-[30px] leading-[1.12] font-extrabold tracking-[-0.03em] text-[#17181A] sm:text-[32px]">
          {inviteToken ? t("titleAccept") : t("titleWelcome")}
        </h1>
        <p className="mt-2 text-sm text-[#62666D]">
          {inviteToken ? t("descAccept") : t("descWelcome")}
        </p>

        <div className="mt-6 space-y-3">
          <InlineAlert
            tone="warning"
            message={!error ? linkErrorMessage : null}
          />
          <InlineAlert tone="error" message={error} />
        </div>

        <Button
          type="button"
          variant="outline"
          loading={googleLoading}
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="mt-5 h-11 w-full gap-2.5 rounded-xl border-[#DADCE0] bg-white text-sm font-semibold text-[#17181A] shadow-[0_1px_2px_rgba(14,17,22,0.04)] hover:bg-[#F8FAFC]"
        >
          <GoogleMark />
          <span>{t("continueWithGoogle")}</span>
        </Button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#62666D]">
          <span className="h-px flex-1 bg-[#E5E7EB]" aria-hidden="true" />
          <span>{t("orContinueWithEmail")}</span>
          <span className="h-px flex-1 bg-[#E5E7EB]" aria-hidden="true" />
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email" className="text-xs font-semibold text-[#17181A]">
              {t("emailLabel")}
            </Label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#62666D]"
                aria-hidden="true"
              />
              <Input
                id="email"
                type="email"
                placeholder={t("emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="h-11 rounded-xl border-[#DADCE0] bg-white pl-10 text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password" className="text-xs font-semibold text-[#17181A]">
              {t("passwordLabel")}
            </Label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#62666D]"
                aria-hidden="true"
              />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="h-11 rounded-xl border-[#DADCE0] bg-white pr-10 pl-10 text-sm text-[#17181A] shadow-none placeholder:tracking-widest placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#62666D] transition-colors hover:text-[#17181A] focus-visible:ring-2 focus-visible:ring-[#FFD426] focus-visible:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {/* Below the input so Tab goes email -> password -> link. */}
            <Link
              href="/forgot-password"
              className="mt-0.5 self-end rounded-sm text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline focus-visible:ring-2 focus-visible:ring-[#FFD426] focus-visible:outline-none"
            >
              {t("forgotPassword")}
            </Link>
          </div>

          <Button
            type="submit"
            loading={loading}
            disabled={googleLoading}
            className="mt-1 h-11 w-full gap-2 rounded-xl bg-[#FFD426] text-sm font-semibold text-[#17181A] shadow-[0_1px_2px_rgba(14,17,22,0.08)] hover:bg-[#F2C313]"
          >
            <span>{t("signIn")}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#62666D]">
          {t("noAccount")}{" "}
          <Link
            href={
              inviteToken
                ? `/signup?invite=${encodeURIComponent(inviteToken)}`
                : "/signup"
            }
            className="rounded-sm font-semibold text-[#17181A] underline underline-offset-4 hover:text-[#17181A] focus-visible:ring-2 focus-visible:ring-[#FFD426] focus-visible:outline-none"
          >
            {t("createAccount")}
          </Link>
        </p>
      </div>
    </AuthScreen>
  );
}
