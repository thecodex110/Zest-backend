// ============================================================
// Configuration — read once at startup from the environment.
//
// The server needs the URL of a Zest instance and an API key.
// Prefers `ZEST_*` env vars and falls back to legacy `WACRM_*` aliases.
// Two opt-in flags decide whether write / broadcast tools are
// registered at all: by default the server is READ-ONLY, so an
// MCP client can never see a tool that mutates data or sends a
// message unless the operator turns it on deliberately. The API
// key's own scopes are still enforced server-side on top of this —
// this is a second, client-side guard, not a replacement.
// ============================================================

export interface Config {
  baseUrl: string;
  apiKey: string;
  enableWrites: boolean;
  enableBroadcasts: boolean;
}

function truthy(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes' || v === 'on';
}

function readEnv(
  env: Record<string, string | undefined>,
  primary: string,
  legacy: string,
): string | undefined {
  const p = env[primary]?.trim();
  if (p) return p;
  const l = env[legacy]?.trim();
  return l || undefined;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const baseUrlRaw = readEnv(env, 'ZEST_BASE_URL', 'WACRM_BASE_URL');
  const apiKey = readEnv(env, 'ZEST_API_KEY', 'WACRM_API_KEY');

  const missing: string[] = [];
  if (!baseUrlRaw) missing.push('ZEST_BASE_URL (or WACRM_BASE_URL)');
  if (!apiKey) missing.push('ZEST_API_KEY (or WACRM_API_KEY)');
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        `Set ZEST_BASE_URL (or legacy WACRM_BASE_URL) to your instance URL (e.g. https://crm.example.com) ` +
        `and ZEST_API_KEY (or legacy WACRM_API_KEY) to a key from Settings → API keys.`,
    );
  }

  // Normalise: strip a trailing slash so path joins are predictable.
  const baseUrl = baseUrlRaw!.replace(/\/+$/, '');
  if (!/^https?:\/\//.test(baseUrl)) {
    throw new Error(
      `ZEST_BASE_URL / WACRM_BASE_URL must start with http:// or https:// (got "${baseUrl}").`,
    );
  }

  const enableWrites = truthy(
    readEnv(env, 'ZEST_ENABLE_WRITES', 'WACRM_ENABLE_WRITES'),
  );
  const enableBroadcasts = truthy(
    readEnv(env, 'ZEST_ENABLE_BROADCASTS', 'WACRM_ENABLE_BROADCASTS'),
  );

  if (enableBroadcasts && !enableWrites) {
    throw new Error(
      'ZEST_ENABLE_BROADCASTS (or WACRM_ENABLE_BROADCASTS) requires ZEST_ENABLE_WRITES (or WACRM_ENABLE_WRITES) to also be set.',
    );
  }

  return {
    baseUrl,
    apiKey: apiKey!,
    enableWrites,
    enableBroadcasts,
  };
}
