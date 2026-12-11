import "server-only";
import type { Attribution } from "@/lib/ghl/lead";
import { submitLead } from "@/lib/ghl/submit";

/**
 * The customizer's consent box, as a version string for the CRM's record of
 * the SMS opt-in. Bump it whenever `CONSENT_TEXT` in `./journey.ts` changes.
 */
export const CUSTOMIZER_CONSENT_VERSION = "2026-12-designer-v1";

/**
 * Send a valid build to the CRM through the site's one door,
 * `lib/ghl/submit.ts` — GoHighLevel, then `LEAD_WEBHOOK_URL`, then the log.
 * The build summary lands in the "Customizer Build" field and the contact's
 * note; the build's tags (tier, home, where, when, pay) go on the contact.
 * Meta's Conversions API is told by `submitLead` itself once the lead lands.
 * Returns null when the lead got through, and the message to show when it
 * did not.
 */
export async function forwardLead(
  lead: {
    name: string;
    phone: string;
    email?: string;
    source: "customizer" | "customizer-save";
    summary: string;
    tags: string[];
    submittedAt: string;
    /** The credit range a financing buyer picked. */
    creditScore?: string;
    /** False for a build typed in at the sales center (in-store mode). */
    websiteLead?: boolean;
    home?: { name: string; url: string };
    message?: string;
  },
  _payload: Record<string, unknown>,
  attribution?: Attribution,
): Promise<string | null> {
  const result = await submitLead({
    form: lead.source === "customizer" ? "home-customizer" : "customizer-save",
    name: lead.name,
    phone: lead.phone,
    email: lead.email || undefined,
    homeName: lead.home?.name,
    homeUrl: lead.home?.url,
    customizerBuild: lead.summary,
    notes: lead.message || undefined,
    tags: [...lead.tags, `sms-consent-${CUSTOMIZER_CONSENT_VERSION}`],
    /* A build typed in at the sales center carries no ad to credit. */
    attribution: lead.websiteLead === false ? undefined : attribution,
  });
  if (!result.ok) {
    console.error(`[${lead.source}] lead not delivered`, { name: lead.name, home: lead.home?.name });
    return "Something broke on our end.";
  }
  return null;
}
