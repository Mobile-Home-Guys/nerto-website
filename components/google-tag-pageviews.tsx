"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { GOOGLE_ADS_ID, gtag } from "@/lib/google-ads";

/**
 * Sends a page view to the Google tag on every in-site navigation.
 *
 * The tag's own snippet in `app/layout.tsx` sends one page view, on the first
 * full page load. Everything after that is a client-side navigation in
 * Next.js — including the step every lead takes: the form's server action
 * calls `redirect("/thank-you?form=…")`, and the browser moves there without
 * reloading. Without this, the thank-you page — the URL Google Ads counts as
 * the conversion — is never reported for a visitor who filled in a form.
 *
 * The first render is skipped, because the snippet already counted it.
 */
export function GoogleTagPageviews() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    gtag()?.("config", GOOGLE_ADS_ID, {
      page_location: window.location.href,
      page_path: window.location.pathname + window.location.search,
      page_title: document.title,
    });
  }, [pathname]);

  return null;
}
