"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Lightweight client-side session probe for the public landing page.
 * Keeps `/` statically prerenderable (`○`) for anonymous search crawlers and
 * CDN caches while seamlessly upgrading header/CTA buttons to "Open dashboard"
 * when an authenticated browser opens `/`.
 */
export function useLandingSession(): { isAuthenticated: boolean } {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    let active = true;
    const supabase = createClient();

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setIsAuthenticated(Boolean(data.session?.user));
      })
      .catch(() => {
        if (active) setIsAuthenticated(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsAuthenticated(Boolean(session?.user));
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { isAuthenticated };
}
