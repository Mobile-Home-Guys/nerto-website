/**
 * Tells the agency's AI app that a buyer asked for a lot tour or booked one,
 * once the contact is in GHL. The app then puts the contact's pipeline card
 * in the Lot Appointment stage: it moves an earlier card, reopens a lost
 * one or makes one, and never moves a card back from a visit, a deal or a
 * sale. The app does the GHL work with its own token, so this site's key
 * needs no opportunity access.
 *
 * The relay URL and its credential are in `lib/relay.ts` (GHL_RELAY_URL,
 * "off" switches the notice off).
 *
 * Never throws and never fails the visitor's submission: a failure is logged.
 */

import { clean, oidcToken, relayUrl } from "./relay";

export type TourKind = "request" | "booking";

export async function sendTourNotice(contactId: string, kind: TourKind, locationId?: string): Promise<void> {
  const base = relayUrl();
  if (!base || !contactId) return;
  try {
    const token = await oidcToken();
    if (!token) {
      console.error("[tour-notice] no Vercel OIDC token on this request; the lot appointment card was not set");
      return;
    }
    const res = await fetch(`${base}/mhg/tour`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ contactId, kind, locationId: clean(locationId) }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const text = (await res.text().catch(() => "")).slice(0, 300);
    if (res.ok) console.log("[tour-notice]", contactId, text);
    else console.error("[tour-notice] failed", res.status, contactId, text);
  } catch (err) {
    console.error("[tour-notice] failed", contactId, err instanceof Error ? err.message : err);
  }
}
