/**
 * Emails a website lead to the dealer's team, the way the agency's other
 * dealer sites do (Tulsa Home Center's `lib/ghl.ts`): once GHL has the
 * contact, the site posts the lead to the AI app's relay at `/mhg/lead-alert`
 * and the app's "Website lead emails" automation sends one email per lead to
 * the people listed there (who it is, how to reach them, which form,
 * everything the form sent, and a link to the contact in GHL). Who gets it is
 * set in the AI app, not here: with the automation off, or nobody listed,
 * the app answers so and sends nothing.
 *
 * The agency's test leads (first name "TEST MHG Lead", or an example.com
 * email) go only to the automation's test list, never to the dealer.
 *
 * Never throws and never fails the visitor's submission: a failure is logged.
 */
import { oidcToken, relayUrl } from "./relay";

export type LeadAlert = {
  contactId: string;
  name: string;
  /** E.164 when it could be read as one, else as typed. */
  phone?: string;
  email?: string;
  /** Which form, as staff read it, e.g. "Website — Walkthrough request". */
  form: string;
  /** The note the site wrote on the contact: everything the form sent. */
  details: string;
};

export async function sendLeadAlert(lead: LeadAlert): Promise<void> {
  const base = relayUrl();
  if (!base || !lead.contactId) return;
  try {
    const token = await oidcToken();
    if (!token) {
      console.error("[lead-alert] no Vercel OIDC token on this request; no lead email sent", lead.contactId);
      return;
    }
    const res = await fetch(`${base}/mhg/lead-alert`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        contactId: lead.contactId,
        name: lead.name.trim(),
        phone: lead.phone ?? "",
        email: lead.email || undefined,
        form: lead.form,
        details: lead.details,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    // One line per lead email (the app's answer: off, no_recipients, sent/failed).
    const text = (await res.text().catch(() => "")).slice(0, 300);
    if (res.ok) console.log("[lead-alert]", lead.contactId, text);
    else console.error("[lead-alert] failed", res.status, lead.contactId, text);
  } catch (err) {
    console.error("[lead-alert] failed", lead.contactId, err instanceof Error ? err.message : err);
  }
}
