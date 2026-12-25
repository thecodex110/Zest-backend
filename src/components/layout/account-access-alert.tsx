"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";

import { useAuth } from "@/hooks/use-auth";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { cn } from "@/lib/utils";

/**
 * Surfaces actionable database or membership errors instead of letting
 * the workspace silently treat every write as read-only (#471).
 * Never suppresses errors or bypasses RLS.
 */
export function AccountAccessAlert() {
  const { accountStatus, accountStatusDetail, refreshProfile } = useAuth();
  const t = useTranslations("AccountAccess");
  const [retrying, setRetrying] = useState(false);

  if (accountStatus === "loading" || accountStatus === "ready") return null;

  const retry = async () => {
    setRetrying(true);
    try {
      await refreshProfile();
    } finally {
      setRetrying(false);
    }
  };

  const titleKey =
    accountStatus === "schema_missing"
      ? "schemaMissingTitle"
      : accountStatus === "unlinked"
        ? "unlinkedTitle"
        : "errorTitle";

  const bodyKey =
    accountStatus === "schema_missing"
      ? "schemaMissingBody"
      : accountStatus === "unlinked"
        ? "unlinkedBody"
        : "errorBody";

  return (
    <Alert variant="destructive" className="mb-4">
      <TriangleAlert />
      <AlertTitle>{t(titleKey)}</AlertTitle>
      <AlertDescription>
        {t(bodyKey)}
        {accountStatusDetail ? (
          <span className="mt-1 block font-mono text-xs opacity-80">
            {accountStatusDetail}
          </span>
        ) : null}
      </AlertDescription>
      <AlertAction className="flex items-center gap-2">
        {accountStatus === "schema_missing" ? (
          <Link
            href="/help#database-setup"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          >
            {t("setupGuide")}
          </Link>
        ) : null}
        <Button size="sm" variant="outline" loading={retrying} onClick={retry}>
          {t("retry")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
