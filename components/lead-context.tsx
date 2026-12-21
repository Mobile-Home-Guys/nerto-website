"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { attributionField } from "@/lib/attribution";
import { useSavedHomes } from "./saved-homes";

/**
 * Three hidden inputs that every lead form on the site carries: where the
 * visitor came from, which homes they have hearted, and how long the form was
 * on screen before it was sent.
 *
 * Both are things the site already knows and the CRM otherwise never learns.
 * The shortlist in particular is worth more than most of the form above it —
 * a visitor who filled in one enquiry having saved four double-sections has
 * told you what to talk about.
 *
 * Neither value exists on the server, so both are read the way
 * `components/saved-homes.tsx` reads localStorage: an external store with an
 * empty server snapshot, which hydrates cleanly and needs no effect to swap
 * itself in. A form submitted in the same tick as it appeared simply carries
 * neither, which is the right failure — the lead still lands.
 */

/* The attribution is fixed for the session, so there is nothing to subscribe
   to; the snapshot changes only when the component itself re-renders on a new
   page, which is exactly when the conversion page has changed. */
const subscribeNever = () => () => {};
const serverSnapshot = () => "";

/**
 * How long the form has been on screen when it is sent, written into the
 * submission at the moment the browser builds it (the `formdata` event, which
 * React's form actions fire). `lib/spam.ts` treats a form sent within a couple
 * of seconds of appearing as a script. Both ends of the measurement are this
 * browser's own clock, so the server's clock never comes into it. A page that
 * runs no script sends nothing, and nothing is held against it.
 */
function useElapsedField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const shown = performance.now();
    const stamp = (e: FormDataEvent) =>
      e.formData.set("elapsedMs", String(Math.round(performance.now() - shown)));
    form.addEventListener("formdata", stamp);
    return () => form.removeEventListener("formdata", stamp);
  }, []);
  return ref;
}

export function LeadContext() {
  const elapsedRef = useElapsedField();
  const attribution = useSyncExternalStore(
    subscribeNever,
    attributionField,
    serverSnapshot,
  );
  const { saved, ready } = useSavedHomes();

  return (
    <>
      <input type="hidden" name="attribution" value={attribution} readOnly />
      <input
        type="hidden"
        name="savedHomes"
        value={ready ? saved.slice(0, 30).join(",") : ""}
        readOnly
      />
      <input ref={elapsedRef} type="hidden" name="elapsedMs" defaultValue="" />
    </>
  );
}
