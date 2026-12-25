"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { AuthScreen, InlineAlert } from "@/components/auth/auth-card-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, CheckCircle } from "lucide-react";

// `useSearchParams` opts the component out of static prerendering
// unless wrapped in Suspense — same pattern as /login.
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupPageInner />
    </Suspense>
  );
}

function SignupPageInner() {
  const searchParams = useSearchParams();
  // When the user lands here from `/join/<token>` we carry the
  // invite token in the query so it survives the signup → email
  // verification → redirect round-trip. `emailRedirectTo` below
  // sends the verified user to /join/<token> so they land on the
  // redeem step instead of being dropped on /dashboard.
  const inviteToken = searchParams.get("invite");
  const t = useTranslations("SignupPage");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t("passwordsMismatch"));
      return;
    }

    if (password.length < 6) {
      setError(t("passwordTooShort"));
      return;
    }

    setLoading(true);

    // Always name our own origin as the place the confirmation link
    // returns to. Previously this was left unset unless an invite was
    // involved, so Supabase fell back to its Site URL — which on a
    // freshly-created or self-hosted project is `http://localhost:3000`
    // (issue #595) — and even when the Site URL was right the link
    // landed on `/` with an unexchanged `?code=`, so the user had to
    // sign in again after verifying. /auth/callback exchanges the link
    // for a session and forwards to `next` (issue #592). Supabase still
    // has to allow this origin under Authentication → URL Configuration
    // → Redirect URLs; see docs/auth-emails.md.
    const next = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
          emailRedirectTo,
        },
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      setSuccess(true);
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account.");
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthScreen>
        <div>
          <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-[#FFF5CC] text-[#17181A] ring-1 ring-[#F2C313]">
            <CheckCircle className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#17181A]">
            {t("checkEmailTitle")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#62666D]">
            {t.rich("checkEmailDesc", {
              email,
              strong: (chunks) => (
                <span className="font-semibold text-[#17181A]">{chunks}</span>
              ),
            })}
          </p>
          <div className="mt-6">
            <Link
              href={
                inviteToken
                  ? `/login?invite=${encodeURIComponent(inviteToken)}`
                  : "/login"
              }
            >
              <Button
                variant="outline"
                className="h-11 w-full rounded-xl border-[#DADCE0] bg-white text-sm font-semibold text-[#17181A] hover:bg-[#F8FAFC]"
              >
                {t("backToSignIn")}
              </Button>
            </Link>
          </div>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <div>
        <h1 className="text-[28px] leading-[1.15] font-extrabold tracking-[-0.03em] text-[#17181A] sm:text-[30px]">
          {inviteToken ? t("titleJoin") : t("title")}
        </h1>
        <p className="mt-2 text-sm text-[#62666D]">
          {inviteToken ? t("descJoin") : t("desc")}
        </p>

        <form onSubmit={handleSignup} className="mt-6 flex flex-col gap-3.5">
          <InlineAlert tone="error" message={error} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fullName" className="text-xs font-semibold text-[#17181A]">
              {t("fullNameLabel")}
            </Label>
            <Input
              id="fullName"
              type="text"
              placeholder={t("fullNamePlaceholder")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="h-11 rounded-xl border-[#DADCE0] bg-white text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email" className="text-xs font-semibold text-[#17181A]">
              {t("emailLabel")}
            </Label>
            <Input
              id="email"
              type="email"
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 rounded-xl border-[#DADCE0] bg-white text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password" className="text-xs font-semibold text-[#17181A]">
              {t("passwordLabel")}
            </Label>
            <Input
              id="password"
              type="password"
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11 rounded-xl border-[#DADCE0] bg-white text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword" className="text-xs font-semibold text-[#17181A]">
              {t("confirmPasswordLabel")}
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder={t("confirmPasswordPlaceholder")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="h-11 rounded-xl border-[#DADCE0] bg-white text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
            />
          </div>

          <Button
            type="submit"
            loading={loading}
            className="mt-2 h-11 w-full gap-2 rounded-xl bg-[#FFD426] text-sm font-semibold text-[#17181A] shadow-[0_1px_2px_rgba(14,17,22,0.08)] hover:bg-[#F2C313]"
          >
            <span>{t("submit")}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#62666D]">
          {t("haveAccount")}{" "}
          <Link
            href={
              inviteToken
                ? `/login?invite=${encodeURIComponent(inviteToken)}`
                : "/login"
            }
            className="rounded-sm font-semibold text-[#17181A] underline underline-offset-4 hover:text-[#17181A] focus-visible:ring-2 focus-visible:ring-[#FFD426] focus-visible:outline-none"
          >
            {t("signIn")}
          </Link>
        </p>
      </div>
    </AuthScreen>
  );
}
