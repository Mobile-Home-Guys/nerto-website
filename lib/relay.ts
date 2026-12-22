/**
 * The agency AI app's site relay for this dealer, and the credential a call
 * to it carries. Shared by the calls this site makes to the app that are not
 * GHL calls: the tour notice (`lib/tour-notice.ts`) and the lead email
 * (`lib/lead-alert.ts`).
 *
 *   GHL_RELAY_URL   Optional. https://ai.mhgbrain.com/api/site-relay/<tenantId>.
 *                   Defaults to NERTO's. "off" switches both calls off.
 *
 * Auth: this deployment's own short-lived Vercel OIDC token, no secret to
 * store. The app accepts only the production deployment of the project it
 * has registered for NERTO's tenant.
 */

const DEFAULT_RELAY = "https://ai.mhgbrain.com/api/site-relay/44eb8844-519a-4ec7-b0e5-66a6a8a6d0b8";

export const clean = (v?: string | null) => v?.trim() || undefined;

/** The relay's base URL, or undefined when switched off. */
export function relayUrl(): string | undefined {
  const env = clean(process.env.GHL_RELAY_URL);
  if (env?.toLowerCase() === "off") return undefined;
  return (env ?? DEFAULT_RELAY).replace(/\/+$/, "");
}

/** This request's Vercel OIDC token (request context, then headers, then env). */
export async function oidcToken(): Promise<string | undefined> {
  const ctx = (globalThis as Record<symbol, { get?: () => { headers?: Record<string, string> } } | undefined>)[
    Symbol.for("@vercel/request-context")
  ];
  const fromContext = clean(ctx?.get?.()?.headers?.["x-vercel-oidc-token"]);
  if (fromContext) return fromContext;
  try {
    const { headers } = await import("next/headers");
    const fromHeaders = clean((await headers()).get("x-vercel-oidc-token"));
    if (fromHeaders) return fromHeaders;
  } catch {
    /* outside a request */
  }
  return clean(process.env.VERCEL_OIDC_TOKEN);
}
