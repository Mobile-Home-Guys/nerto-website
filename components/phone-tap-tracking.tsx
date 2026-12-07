"use client";

import { useEffect } from "react";
import { gtag, phoneConversionSendTo } from "@/lib/google-ads";
import { site } from "@/lib/site";
import { fbq } from "@/lib/meta-pixel";

const digits = (v: string) => v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
/** NERTO's own number. Taps on a lender's number (financing pages) are not NERTO leads. */
const OWN = digits(site.phoneHref);

/**
 * Counts a tap on NERTO's phone number, anywhere on the site, as a lead.
 *
 * One listener on the document catches every `tel:` link — header, footer,
 * floating call button, call bar, chat widget, forms, landing pages — so a
 * new button needs no wiring. Each tap sends GA4 a `phone_tap` event and,
 * once the phone conversion's label is set in `lib/google-ads.ts`, the
 * Google Ads conversion. Once per visit: a visitor who taps twice is still
 * one caller.
 */
export function PhoneTapTracking() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = e.target as Element | null;
      const link = target?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
      if (!link) return;
      if (digits(link.getAttribute("href") ?? "") !== OWN) return;

      const key = "nerto:phone-tap";
      try {
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, "1");
      } catch {
        /* Blocked storage: count it anyway rather than lose it. */
      }

      fbq()?.("track", "Contact", { content_name: "phone_tap" });

      const send = gtag();
      if (!send) return;
      send("event", "phone_tap", {
        link_text: (link.textContent ?? "").trim().slice(0, 100),
        page_path: window.location.pathname,
        transport_type: "beacon",
      });
      if (phoneConversionSendTo) {
        send("event", "conversion", { send_to: phoneConversionSendTo, transport_type: "beacon" });
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
