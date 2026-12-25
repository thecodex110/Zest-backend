"use client";

// ============================================================
// /reset-password — the form the password-reset email leads to.
//
// The emailed link lands on /auth/callback, which exchanges it for a
// session and 303s here. So on arrival the visitor either has a
// recovery session (show the form) or doesn't (the link was spent,
// expired, or opened in a browser without the PKCE verifier cookie —
// say so, with a way to request a new one). Bouncing to /login with
// no explanation was the locked-out experience issue #592 describes.
//
// Not gated by the middleware on purpose: the "expired" state must be
// reachable signed-out, and a signed-in visitor must not be redirected
// away from the very page they need.
// ============================================================

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { AuthScreen, InlineAlert } from "@/components/auth/auth-card-shell";
import { Skeleton } from "@/components/dashboard/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, CheckCircle, MailX } from "lucide-react";

type Status = "checking" | "ready" | "expired" | "done";

export default function ResetPasswordPage() {
  const t = useTranslations("ResetPasswordPage");

  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function checkSession() {
      try {
        const supabase = createClient();
        // The callback wrote the session cookies server-side; the browser
        // client reads them here. No user → the link didn't yield a session.
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!cancelled) setStatus(user ? "ready" : "expired");
      } catch {
        if (!cancelled) setStatus("expired");
      }
    }
    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t("passwordsMismatch"));
      return;
    }
    // Same floor as /signup.
    if (password.length < 6) {
      setError(t("passwordTooShort"));
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      setSaving(false);

      if (error) {
        setError(error.message);
        return;
      }
      setStatus("done");
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Unable to update password.");
    }
  };

  if (status === "checking") {
    return (
      <AuthScreen>
        <div>
          <Skeleton className="h-8 w-44" />
          <Skeleton className="mt-2 h-4 w-56" />
          <div className="mt-6 space-y-3">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <p className="text-center text-xs text-[#62666D]">
              {t("checking")}
            </p>
          </div>
        </div>
      </AuthScreen>
    );
  }

  if (status === "expired") {
    return (
      <AuthScreen>
        <div>
          <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
            <MailX className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#17181A]">
            {t("expiredTitle")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#62666D]">
            {t("expiredDesc")}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link href="/forgot-password">
              <Button className="h-11 w-full rounded-xl bg-[#FFD426] text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]">
                {t("requestNewLink")}
              </Button>
            </Link>
            <Link href="/login">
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

  if (status === "done") {
    return (
      <AuthScreen>
        <div>
          <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-[#FFF5CC] text-[#17181A] ring-1 ring-[#F2C313]">
            <CheckCircle className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#17181A]">
            {t("successTitle")}
          </h1>
          <p className="mt-2 text-sm text-[#62666D]">
            {t("successDesc")}
          </p>
          <Button
            className="mt-6 h-11 w-full rounded-xl bg-[#FFD426] text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
            onClick={() => {
              // Full-page navigation, like /login: the middleware
              // gating /dashboard must see the session cookies on a
              // fresh top-level request, which a soft router.push
              // can race (issue #365).
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate full reload so the auth cookies reach the middleware
              window.location.href = "/dashboard";
            }}
          >
            {t("continueToDashboard")}
          </Button>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <div>
        <h1 className="text-[28px] leading-[1.15] font-extrabold tracking-[-0.03em] text-[#17181A] sm:text-[30px]">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-[#62666D]">{t("desc")}</p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <InlineAlert tone="error" message={error} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password" className="text-xs font-semibold text-[#17181A]">
              {t("passwordLabel")}
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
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
              autoComplete="new-password"
              placeholder={t("confirmPasswordPlaceholder")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="h-11 rounded-xl border-[#DADCE0] bg-white text-sm text-[#17181A] shadow-none placeholder:text-[#9CA3AF] focus-visible:border-[#FFD426] focus-visible:ring-[#FFD426]/30"
            />
          </div>

          <Button
            type="submit"
            loading={saving}
            className="mt-1 h-11 w-full gap-2 rounded-xl bg-[#FFD426] text-sm font-semibold text-[#17181A] shadow-[0_1px_2px_rgba(14,17,22,0.08)] hover:bg-[#F2C313]"
          >
            <span>{t("submit")}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>
      </div>
    </AuthScreen>
  );
}
