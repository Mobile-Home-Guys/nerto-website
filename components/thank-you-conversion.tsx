"use client";

import { useEffect } from "react";
import { conversionSendTo, gtag } from "@/lib/google-ads";
import { fbq, leadEventId, rotateLeadEventId } from "@/lib/meta-pixel";

/**
 * Fires on the thank-you page: a `generate_lead` event naming the form, and —
 * when `NEXT_PUBLIC_GOOGLE_ADS_CONVERSION` holds the lead conversion's
 * "AW-…/label" — that Google Ads conversion. Once per page, per form.
 */
export function ThankYouConversion({ form }: { form: string }) {
  useEffect(() => {
    const send = gtag();
    /* A refresh of the thank-you page is not a second lead. */
    const key = `nerto:converted:${form}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* Blocked storage: count it anyway rather than lose it. */
    }
    if (send) {
      send("event", "generate_lead", { form_name: form });
      if (conversionSendTo) send("event", "conversion", { send_to: conversionSendTo });
    }
    /* Meta: the same event id the server sent with the lead, then a fresh one
       for any later enquiry. */
    const eventID = leadEventId();
    const meta = fbq();
    if (meta && eventID) {
      meta("track", "Lead", { content_name: form }, { eventID });
      rotateLeadEventId();
    }
  }, [form]);

  return null;
}
