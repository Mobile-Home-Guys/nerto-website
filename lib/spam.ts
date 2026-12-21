/**
 * Spam screening for the site's lead forms.
 *
 * The honeypot (`company`, hidden) already drops the dumbest bots before
 * anything here runs. What gets past it is mostly people, or people with a
 * script: agencies and directories pasting a sales pitch into the message box
 * of the walkthrough form — "I checked your website and saw a few ranking
 * issues", "We run a travel catalogue and would like to add your business" —
 * often with a placeholder phone like 1000000000.
 *
 * Nothing here deletes a lead. A submission that scores at or above
 * `THRESHOLD` still reaches GoHighLevel, with its note, but as possible spam:
 * its own source and tag, no lead tag (so no workflow, no AI texts), no
 * opportunity, no Meta Lead event and no thank-you page (so no ad
 * conversion). Staff can find every one under the `possible-spam` tag and
 * move a real buyer back by hand.
 *
 * Set `SPAM_FILTER=off` to send everything through as before.
 *
 * Pure and server-safe: no I/O, so it can be unit-tested with plain node.
 */

export const SPAM_TAG = "possible-spam";
export const SPAM_SOURCE = "Possible spam (website form)";

/** Points needed to hold a lead as possible spam. */
const THRESHOLD = 2;

/** Under this, no person filled the form in; a script did. Milliseconds. */
const MIN_FILL_MS = 2500;

/** The site's own domain — a link to one of its listings is not a pitch. */
const OWN_DOMAIN = /newenglandrenttoown\.com/i;

/**
 * Phrases that turn up in vendor pitches and almost never in a buyer's note
 * about a home. Each one that matches is one point, so a single phrase
 * ("can we have a quick call?") is never enough on its own.
 */
const PITCH: [RegExp, string][] = [
  [/\bseo\b|search engine|\bserp\b/i, "SEO pitch"],
  [/\b(aeo|geo)\b|answer engine|generative engine/i, "AEO/GEO pitch"],
  [/backlinks?|domain authority/i, "backlinks"],
  [/\b(gmb|gbp)\b|google (my business|business profile|maps (ranking|listing))/i, "Google listing pitch"],
  [/\branking(s)?\b|\brank (higher|better|on|in)\b/i, "rankings"],
  [/\baudit\b/i, "audit offer"],
  [/web ?design|website (design|redesign|development)|redesign/i, "web design pitch"],
  [/digital marketing|marketing (agency|services|team|strategy)|social media (management|marketing|growth)/i, "marketing pitch"],
  [/lead gen(eration)?|(more|qualified|new) (leads|customers|clients)\b|appointments? for you/i, "lead-gen pitch"],
  [/\bugc\b|influencer|content creator/i, "creator pitch"],
  /* Not a bare "VA": buyers ask about VA loans. */
  [/virtual assistants?/i, "VA pitch"],
  [/(improve|boost|increase|grow) (your )?(online )?(visibility|presence|traffic|sales|revenue|reach)/i, "growth pitch"],
  [/\bbusinesses\b|(grow|scale|promote|list|add|feature) your (business|company)/i, "talks about businesses"],
  [/(travel )?catalogue|business (directory|listing)|free listing|no commission/i, "directory listing pitch"],
  /* Not "quick call" or "15 min" alone: buyers say both ("we're 15 min away"). */
  [/google meet|zoom (call|meeting)|calendly|\b(10|15|20|30)[- ]?minute (call|chat|meeting|google|zoom)/i, "meeting request"],
  [/reply\s+(me\s+)?to get|send "?yes"?|reply "?yes"?\b|reply with "?yes/i, "reply-yes ask"],
  [/unsubscribe|opt[- ]?out|reply stop|not interested\?/i, "mailing-list footer"],
  [/\bwe (help|work with|specialize|offer|provide|build|run)\b/i, "we-help-businesses"],
  [/\bour (agency|services|clients|platform|portfolio|company)\b/i, "our-agency"],
  [/\bI (checked|visited|reviewed|came across|found|noticed|was (looking at|reviewing|on)) your (website|site|business|company|profile|page)/i, "I-checked-your-site"],
  [/partnership|collaborat|sponsor(ship)?/i, "partnership pitch"],
  [/(business|working capital|merchant) (loan|funding|cash advance)|funding for your/i, "funding pitch"],
  [/best regards,?\s*\n|kind regards,?\s*\n/i, "letter sign-off"],
];

const LINK_RE = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;
const DOMAIN_RE = /\b[a-z0-9-]+\.(com|net|org|io|co|ai|biz|info|agency|online|site|xyz)\b/gi;
/** Sites a buyer names to say where they saw a home or how to reach them. */
const BUYER_SITES = /^(zillow|realtor|trulia|redfin|homes|craigslist|facebook|fb|marketplace|instagram|youtube|tiktok|google|gmail|yahoo|aol|hotmail|outlook|icloud|me|msn|live|comcast|myfairpoint|roadrunner|maine)\./i;
const EMAIL_RE = /[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}/gi;

/**
 * A ten-digit North American number that cannot be dialled: an area code or
 * exchange starting 0 or 1, one digit repeated, a run like 1234567890, or a
 * 555-01xx film number. Returns a reason, or nothing for a plausible number.
 */
export function fakePhone(phone: string | undefined): string | undefined {
  if (!phone) return undefined;
  let d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10) return undefined; // the form's own check handles length
  if (/^(\d)\1{9}$/.test(d)) return "phone is one digit repeated";
  if ("01234567890123456789".includes(d) || "98765432109876543210".includes(d))
    return "phone is a run of digits";
  if (/^[01]/.test(d)) return "phone has no real area code";
  if (/^\d{3}[01]/.test(d)) return "phone has no real exchange";
  if (/^\d{3}55501\d\d$/.test(d)) return "phone is a 555 placeholder";
  return undefined;
}

export type SpamInput = {
  name?: string;
  email?: string;
  phone?: string;
  /** Any free text the visitor typed: the message box, notes. */
  message?: string;
  /**
   * How long the form was on screen before it was sent, from
   * `components/lead-context.tsx`. Absent when the page ran no script —
   * which a real visitor can do, so absence counts for nothing.
   */
  elapsedMs?: string | number;
};

export type SpamVerdict = {
  spam: boolean;
  score: number;
  reasons: string[];
};

export function spamFilterOn(): boolean {
  return (process.env.SPAM_FILTER ?? "").trim().toLowerCase() !== "off";
}

export function screenLead(input: SpamInput): SpamVerdict {
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };

  const elapsed = Number(input.elapsedMs);
  if (input.elapsedMs !== undefined && input.elapsedMs !== "" && Number.isFinite(elapsed) && elapsed >= 0 && elapsed < MIN_FILL_MS)
    add(THRESHOLD, `form sent ${(elapsed / 1000).toFixed(1)}s after the page loaded`);

  const phone = fakePhone(input.phone);
  if (phone) add(THRESHOLD, phone);

  const message = (input.message ?? "").trim();
  if (message) {
    /* "Hi http://newenglandrenttoown.com," — a pitch tool's mail merge, which
       greets the website rather than a person. */
    if (/^(hi|hello|hey|dear)\s+(https?:\/\/|www\.)/i.test(message))
      add(THRESHOLD, "greets the website address");

    const own = (input.email ?? "").toLowerCase();
    const otherEmails = (message.match(EMAIL_RE) ?? []).filter((e) => e.toLowerCase() !== own);
    if (otherEmails.length) add(1, "asks to be emailed at another address");

    /* Email addresses out first, so gmail.com in one is not read as a link. */
    const text = message.replace(EMAIL_RE, " ");
    const links = (text.match(LINK_RE) ?? []).filter((u) => !OWN_DOMAIN.test(u));
    if (links.length) {
      add(THRESHOLD, `links to ${links[0].replace(/[),.]+$/, "")}`);
    } else {
      /* A bare name like zillow.com is how a buyer says where they saw a
         home, so it is only one point. */
      const domains = (text.match(DOMAIN_RE) ?? []).filter(
        (u) => !OWN_DOMAIN.test(u) && !BUYER_SITES.test(u),
      );
      if (domains.length) add(1, `mentions ${domains[0]}`);
    }

    for (const [re, reason] of PITCH) if (re.test(message)) add(1, reason);
  }

  /* De-duplicate in case a reason was added twice by overlapping rules. */
  const unique = [...new Set(reasons)];
  return { spam: spamFilterOn() && score >= THRESHOLD, score, reasons: unique };
}
