---
name: crm
description: Edit the CRM integration — how leads reach GoHighLevel, which custom fields they fill in, the chat widget's script and behaviour, lead attribution, tags, pipelines, and the webhook fallback. Use for any request about GHL, HighLevel, the CRM, a custom field or custom value, the chat bubble, where leads go, or what a form sends.
---

# Leads, GoHighLevel, and the chat widget

Every lead capture on the site goes through one function. There is no second
path, and adding one is the mistake this file exists to prevent.

```
form or chat  →  server validation  →  submitLead()  →  GHL   (if configured)
                                                     →  webhook (if set)
                                                     →  server log (if neither)
```

## Where things live

| File | What it holds |
| --- | --- |
| `lib/ghl/fields.ts` | **The one list** of contact custom fields. Read at request time by the client and by the setup script |
| `lib/ghl/custom-values.ts` | Location-level custom values, derived from `lib/site.ts` |
| `lib/ghl/lead.ts` | `SiteLead` — the union of everything any form asks — and the form ids |
| `lib/ghl/map.ts` | Which answer lands in which field, the note's prose, the tags |
| `lib/ghl/client.ts` | HTTP: token, field-id resolution, `/contacts/upsert`, notes, opportunities |
| `lib/ghl/submit.ts` | The single door out. Never throws; returns whether anything took the lead |
| `lib/attribution.ts` | First-touch UTMs and referrer, and the defensive parser for them |
| `lib/chat.ts` | Every word the chat widget says |
| `lib/ghl/chat-embed.ts` | Parses `CHAT_WIDGET` — GHL's own widget, when one is configured |
| `components/chat-widget.tsx` | The widget. Holds no copy |
| `components/lead-context.tsx` | The two hidden inputs every form carries |
| `scripts/ghl-setup.mjs` | Creates the fields and values in a sub-account. `ensure` is the deploy's own run |

## Adding a field the site sends

Four edits, in this order, and none of them optional:

1. `lib/ghl/fields.ts` — a new entry. `fieldKey` must be what GHL will derive
   from `name`: lowercased, spaces to underscores, punctuation dropped.
2. `lib/ghl/lead.ts` — the property on `SiteLead`, if it is a new answer
   rather than a new home for an existing one.
3. `lib/ghl/map.ts` — one line in `fieldValues`, and a `row(...)` in the note
   if a salesperson would want to read it.
4. `npm run ghl:setup` against the live sub-account, so the field exists.

Skip step 4 and the site logs a warning naming the field and sends the lead
without it. That is deliberate: a missing field never costs a lead.

## Rules

- **The list is the contract.** A field the runtime sends and the script does
  not create is a field nobody sees. Both read `fields.ts`; keep it that way.
- **Never rename a field's `name` casually.** GHL derives `fieldKey` once, at
  creation, and never again. A rename here leaves the old field standing in
  the CRM under the old key. Rename in GHL's UI too, or accept two fields.
- **Dropdown values are labels.** The site's `<select>`s submit slugs
  (`under-50k`); GHL stores what a human reads (`Under $50,000`). `optionLabel`
  does the translation and passes unknown values through rather than dropping
  them.
- **Never throw at a visitor.** `submitLead` swallows everything and returns a
  boolean. A CRM outage shows a phone number, not a stack trace.
- **Never add a third-party script.** The chat widget is the site's own code
  for a reason: no CDN, no cookie, no iframe, and it matches the skin.
- **Never let the chat imply a human or an AI is answering.** It says what it
  is in its first message. Editing `CHAT_GREETING` to remove that is a
  misrepresentation, not a copy change.
- **Never invent a business fact in `custom-values.ts`.** It reads
  `lib/site.ts`; if the site does not publish it, the CRM does not get it.
- **Never render both chat widgets.** `CHAT_WIDGET` set means GHL's; unset
  means the built-in one. `app/layout.tsx` chooses, and that `else` is load
  bearing.
- **Never inject a snippet from configuration straight into the page.**
  `chat-embed.ts` parses out the `src` and the `data-*` attributes, refuses
  any host but `leadconnectorhq.com` over HTTPS, and drops everything else.

## Spam

`lib/spam.ts` screens every form submission after validation and before
`submitLead`. The hidden `company` honeypot still drops bots outright. Beyond
it, points are scored: a placeholder phone (1000000000, 555-01xx, no real area
code), a form sent within 2.5 s of appearing (`elapsedMs`, written by
`components/lead-context.tsx`), a link in the message, a message that greets
the website ("Hi http://…"), and one point per vendor-pitch phrase (SEO,
rankings, audit, GMB, "we help businesses", Google Meet…). Two points holds
the lead as possible spam.

Held is not dropped. The contact still reaches GHL with its note, which opens
with why it was held, but with source `Possible spam (website form)`, only the
`possible-spam` tag, no lead tag (so no workflow and no AI), no default tags,
no opportunity, no Meta Lead, no tour notice, and no thank-you page (so no ad
conversion). The visitor sees the ordinary thanks. To release a real buyer,
remove `possible-spam` and add the lead tag in GHL. `SPAM_FILTER=off` turns the
whole thing off.

Tune by editing the `PITCH` list, never by lowering `THRESHOLD`: one buyer
phrase ("can we do a quick call?") must never be enough on its own.

## The lead tag

Every submission cycles `GHL_LEAD_TAG` (default `MHG_WEBSITE_LEAD`) on the
contact: added if new, removed and re-added if already there. The removal is
the point — GHL's tag trigger fires on the transition, not the state, so a
returning visitor with the tag already on them would start no workflow.

Two rules around it. The add is the call that matters: a failed remove is
logged and the add still runs, because the failure to avoid is a lead left
untagged. And one conversation is one inbound — the chat widget's closing
post sends `retag: false` when its opening post already tagged the same
person, so a single chat does not fire the automation twice.

## Environment

`.env.example` is the full list with the scopes spelled out. The short of it:
`GHL_API_TOKEN` (a `pit-` Private Integration Token) and `GHL_LOCATION_ID` turn
the integration on; `GHL_PIPELINE_ID` plus `GHL_PIPELINE_STAGE_ID` add an
opportunity per lead; `GHL_DEFAULT_TAGS` adds tags; `LEAD_WEBHOOK_URL` keeps a
second copy; `GHL_API_VERSION` exists only because GHL changed the
custom-field payload's shape between `2021-07-28` and `v3`.

## Checking it

```bash
npm run ghl:check     # lists every field, present or MISSING. Changes nothing
npm run ghl:setup     # creates what is missing, writes the custom values
npm run ghl:values    # just the custom values — run after editing lib/site.ts
```

Usually none of these need running: `postbuild` in `package.json` runs
`ghl-setup.mjs ensure` after every build, which creates whatever is missing
and nothing else. Two rules about that command, and both matter more than
they look:

- **`ensure` must never fail a build.** It exits 0 on every path — no token,
  no network, a refused field. The site serves pages and takes leads without
  these fields; a deploy blocked on the CRM is the worse outcome.
- **`ensure` never overwrites.** Fields are created only when absent, and
  custom values likewise — somebody may have edited one in GHL deliberately.
  `ghl:values` is the explicit "push `lib/site.ts` over the CRM" command, and
  it stays a thing somebody types.

`ghl:check` is safe against a live account and is the first thing to run when
a lead arrives with empty fields.
