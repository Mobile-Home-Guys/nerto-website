/**
 * The shape of a lead as this site knows it, and the attribution that travels
 * with it.
 *
 * Deliberately free of both worlds: the forms and the chat widget are client
 * components and must not import `./client.ts` (which reads the API token),
 * while the setup script must not import React. Everything shared lives here.
 */

/** Every place on the site a lead can come from. */
export const LEAD_FORMS = [
  "landing-quote",
  "landing-contact",
  "prequalify-page",
  "mainehousing-page",
  "land-deals-map",
  "walkthrough-request",
  "home-design",
  "chat-widget",
  "home-customizer",
  "customizer-save",
] as const;

export type LeadForm = (typeof LEAD_FORMS)[number];

/** What each form is called in the CRM's tags and in the note's first line. */
export const LEAD_FORM_LABEL: Record<LeadForm, string> = {
  "landing-quote": "Hero quote card",
  "landing-contact": "Closing enquiry band",
  "prequalify-page": "Pre-approval page",
  "mainehousing-page": "MaineHousing financing page",
  "land-deals-map": "Land map pre-approval",
  "walkthrough-request": "Walkthrough request",
  "home-design": "Home designer",
  "chat-widget": "Chat widget",
  "home-customizer": "Home customizer",
  "customizer-save": "Home customizer (saved build)",
};

/**
 * First-touch attribution, captured in the browser and posted with the lead.
 * Every field optional: a visitor who typed the domain in has none of it, and
 * an absent fact is left absent rather than guessed at.
 */
export type Attribution = {
  landingPage?: string;
  conversionPage?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  gclid?: string;
  fbclid?: string;
  /** The Meta Lead event id the browser will also send, so Meta counts the lead once. */
  metaEventId?: string;
  /** "on" or "off": whether the visitor allowed ad tracking (`lib/consent.ts`). */
  tracking?: string;
};

/** The union of everything any form on the site asks. */
export type SiteLead = {
  form: LeadForm;
  name: string;
  phone?: string;
  email?: string;
  /** The county's name, not its slug — resolved before it gets here. */
  county?: string;
  /** Free text: where they want to live. */
  location?: string;
  /**
   * One select, two vocabularies. The pre-approval forms ask about land
   * (`own`, `looking`…); the hero card asks who they are (`investor`…).
   * `mapLead` sends each to the field whose options list it belongs to.
   */
  landStatus?: string;
  /** A price band slug from a `<select>`, or a typed monthly payment. */
  budget?: string;
  homeName?: string;
  homeUrl?: string;
  /** Slugs of the homes they hearted, from the browser's shortlist. */
  savedHomes?: string[];
  walkthroughDate?: string;
  walkthroughSlot?: string;
  callFirst?: boolean;
  notes?: string;
  /** A home customizer build, one pick per line — `lib/customizer`. */
  customizerBuild?: string;
  /** Extra tags for this lead, on top of `website` and the form's own. */
  tags?: string[];
  /** The chat conversation, already rendered turn by turn. */
  chatTranscript?: string;
  attribution?: Attribution;
  /**
   * Whether this submission should cycle the CRM's lead tag — off and on
   * again, so the tag-added automation fires for a returning visitor as well
   * as a new one. Default true. The chat widget's closing post sets it false
   * when its opening post already tagged the same person: one conversation is
   * one inbound.
   */
  retag?: boolean;
  /**
   * Why `lib/spam.ts` held this lead as possible spam. Set, and the lead
   * still reaches the CRM with its note, but under its own source and tag and
   * with no lead tag, opportunity or Meta event. Absent for a real lead.
   */
  spamReasons?: string[];
};

export type LeadResult = {
  ok: boolean;
  /** GHL's contact id, when the contact reached GHL. */
  contactId?: string;
  /** Which sinks took it — for the server log, never for the visitor. */
  delivered: string[];
};
