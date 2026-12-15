/**
 * Google Search Console data for the SEO loop, read with a service account
 * (NUXT_GSC_SERVICE_ACCOUNT = its JSON key) so it doesn't depend on any
 * third-party connector. The account must be a user on the property.
 */
const SITE = "sc-domain:memberbook.in";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

interface ServiceAccount { client_email: string; private_key: string; token_uri?: string }

let cached: { token: string; exp: number } | null = null;

function b64url(data: ArrayBuffer | Uint8Array | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToDer(pem: string) {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export function gscConfigured() {
  return Boolean((useRuntimeConfig() as { gscServiceAccount?: string }).gscServiceAccount);
}

function serviceAccount(): ServiceAccount {
  const raw = (useRuntimeConfig() as { gscServiceAccount?: string }).gscServiceAccount || "";
  if (!raw) throw createError({ statusCode: 503, statusMessage: "NUXT_GSC_SERVICE_ACCOUNT is not set" });
  const sa = (typeof raw === "string" ? JSON.parse(raw) : raw) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) throw createError({ statusCode: 500, statusMessage: "Service account key is incomplete" });
  return sa;
}

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp > now + 60) return cached.token;
  const sa = serviceAccount();
  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: tokenUri, iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`));
  const res = await $fetch<{ access_token: string; expires_in: number }>(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${b64url(sig)}` }).toString(),
  });
  cached = { token: res.access_token, exp: now + (res.expires_in || 3600) };
  return cached.token;
}

export interface GscRow { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }

export async function querySearchConsole(opts: { startDate: string; endDate: string; dimensions: string[]; rowLimit?: number; page?: string }) {
  const token = await accessToken();
  const body: Record<string, unknown> = {
    startDate: opts.startDate,
    endDate: opts.endDate,
    dimensions: opts.dimensions,
    rowLimit: Math.min(Math.max(opts.rowLimit ?? 1000, 1), 25000),
  };
  if (opts.page) body.dimensionFilterGroups = [{ filters: [{ dimension: "page", operator: "contains", expression: opts.page }] }];
  const res = await $fetch<{ rows?: GscRow[] }>(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  return res.rows ?? [];
}

/** Sitemaps Google knows for the site: when each was last read and how many URLs it found. */
export async function listSitemaps() {
  const token = await accessToken();
  const res = await $fetch<{ sitemap?: Array<Record<string, unknown>> }>(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.sitemap ?? [];
}
