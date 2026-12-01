"use client";

import { useEffect } from "react";
import { conversionSendTo, gtag } from "@/lib/google-ads";

/**
 * Fires on the thank-you page: a `generate_lead` event naming the form, and —
 * when `NEXT_PUBLIC_GOOGLE_ADS_CONVERSION` holds the lead conversion's
 * "AW-…/label" — that Google Ads conversion. Once per page, per form.
 */
export function ThankYouConversion({ form }: { form: string }) {
  useEffect(() => {
    const send = gtag();
    if (!send) return;
    /* A refresh of the thank-you page is not a second lead. */
    const key = `nerto:converted:${form}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* Blocked storage: count it anyway rather than lose it. */
    }
    send("event", "generate_lead", { form_name: form });
    if (conversionSendTo) send("event", "conversion", { send_to: conversionSendTo });
  }, [form]);

  return null;
}
