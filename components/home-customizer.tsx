"use client";

import Image from "next/image";
import { useActionState, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { sendBuild } from "@/app/listings/[slug]/customize/actions";
import { pickCount } from "@/lib/customizer/build";
import { EMPTY_CUSTOMIZER_STATE } from "@/lib/customizer/lead";
import type { Finish, Group, Palette, Picks, Step } from "@/lib/customizer/types";
import type { SceneKind } from "@/lib/homes";
import { LeadContext } from "./lead-context";
import { buttonStyles, cx, Icon } from "./ui";

export type StagePhoto = { kind: SceneKind; caption: string; src: string };

/**
 * The home customizer: a buyer walks the home room by room, picks each
 * finish from the manufacturer's own décor guide, and sends the build.
 *
 * Every room is shown on the home's own photograph, with the swatch they
 * last tapped held up beside it like a sample card — the guide's real
 * swatch, not a colour guessed at. Picks are kept in this browser, so a
 * buyer who leaves and comes back finds their build where they left it.
 */
export function HomeCustomizer({
  slug,
  name,
  builder,
  palette,
  photos,
  planImage,
}: {
  slug: string;
  name: string;
  builder: string;
  palette: Palette;
  photos: StagePhoto[];
  planImage?: string;
}) {
  const storageKey = `nerto-build:${slug}`;
  /* The build lives in this browser's storage, read the way
     `components/saved-homes.tsx` reads the shortlist: an external store with
     an empty server snapshot, so it hydrates cleanly with no effect. */
  const stored = useSyncExternalStore(subscribeBuilds, () => readBuild(storageKey), () => "");
  const picks = useMemo<Picks>(() => {
    try {
      const v = JSON.parse(stored || "{}");
      return v && typeof v === "object" ? (v as Picks) : {};
    } catch {
      return {};
    }
  }, [stored]);
  const [stepIndex, setStepIndex] = useState(0);
  const [held, setHeld] = useState<{ group: Group; finish: Finish } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const choose = (group: Group, finish: Finish | null) => {
    writeBuild(storageKey, { ...picks, [group.id]: finish ? finish.id : "none" });
    setHeld(finish ? { group, finish } : null);
  };

  const steps = palette.steps;
  const reviewing = stepIndex >= steps.length;
  const step = reviewing ? undefined : steps[stepIndex];
  const { done, total } = pickCount(palette, picks);

  const go = (i: number) => {
    setStepIndex(i);
    setHeld(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={topRef} className="scroll-mt-24">
      <StepTabs steps={steps} picks={picks} active={stepIndex} onGo={go} />

      {step ? (
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <Stage
              photo={photoForScene(photos, step.scene)}
              name={name}
              builder={builder}
              planImage={planImage}
              held={held}
              step={step}
              picks={picks}
            />
          </div>

          <div>
            {step.groups.map((group) => (
              <GroupPicker key={group.id} group={group} picked={picks[group.id]} onPick={choose} />
            ))}

            <StepNav
              back={stepIndex > 0 ? () => go(stepIndex - 1) : undefined}
              next={() => go(stepIndex + 1)}
              nextLabel={stepIndex + 1 < steps.length ? `Next: ${steps[stepIndex + 1].label}` : "Review my build"}
              progress={`${done} of ${total} picked`}
            />
          </div>
        </div>
      ) : (
        <Review
          slug={slug}
          name={name}
          palette={palette}
          picks={picks}
          photos={photos}
          onEdit={(i) => go(i)}
        />
      )}
    </div>
  );
}

/* A build is kept per home in localStorage. A same-tab write fires no
   "storage" event, so writes announce themselves with one of their own. */
const BUILD_EVENT = "nerto-build";
/* Where a build lives when the browser refuses storage, so picks still show. */
const memory: Record<string, string> = {};
function subscribeBuilds(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(BUILD_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(BUILD_EVENT, onChange);
  };
}
function readBuild(key: string): string {
  try {
    return localStorage.getItem(key) ?? memory[key] ?? "";
  } catch {
    return memory[key] ?? "";
  }
}
function writeBuild(key: string, picks: Picks) {
  memory[key] = JSON.stringify(picks);
  try {
    localStorage.setItem(key, memory[key]);
  } catch {
    /* Storage blocked: the build lasts until the page is left. */
  }
  window.dispatchEvent(new Event(BUILD_EVENT));
}

/** The room's own photograph, else the outside, else the first photograph the home has. */
function photoForScene(photos: StagePhoto[], scene: SceneKind): StagePhoto | undefined {
  return (
    photos.find((p) => p.kind === scene) ??
    (scene === "bedroom" ? photos.find((p) => p.kind === "living") : undefined) ??
    photos.find((p) => p.kind === "exterior") ??
    photos[0]
  );
}

function StepTabs({
  steps,
  picks,
  active,
  onGo,
}: {
  steps: Step[];
  picks: Picks;
  active: number;
  onGo: (i: number) => void;
}) {
  const tabs = [...steps.map((s) => s.label), "Review & send"];
  return (
    <nav aria-label="Rooms" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ol className="flex min-w-max gap-2">
        {tabs.map((label, i) => {
          const s = steps[i];
          const complete = s ? s.groups.every((g) => picks[g.id]) : false;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={i === active ? "step" : undefined}
                className={cx(
                  "flex items-center gap-2 rounded-full border px-4 py-2 text-[0.9rem] font-medium transition-colors",
                  i === active
                    ? "border-ink bg-ink text-paper"
                    : "border-line-strong bg-surface text-ink-soft hover:border-ink hover:text-ink",
                )}
              >
                <span
                  className={cx(
                    "grid size-5 place-items-center rounded-full text-[0.7rem]",
                    complete ? "bg-moss text-paper" : i === active ? "bg-paper/20" : "bg-surface-2 text-muted",
                  )}
                  aria-hidden
                >
                  {complete ? <Icon.Check className="size-3" /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Stage({
  photo,
  name,
  builder,
  planImage,
  held,
  step,
  picks,
}: {
  photo?: StagePhoto;
  name: string;
  builder: string;
  planImage?: string;
  held: { group: Group; finish: Finish } | null;
  step: Step;
  picks: Picks;
}) {
  const chosen = step.groups
    .map((g) => ({ group: g, finish: g.finishes.find((f) => f.id === picks[g.id]) }))
    .filter((c): c is { group: Group; finish: Finish } => !!c.finish);

  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-line bg-surface-2">
        {photo ? (
          <Image
            src={photo.src}
            alt={photo.caption || `${name} — ${step.label.toLowerCase()}`}
            fill
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="object-cover"
            priority
          />
        ) : planImage ? (
          <Image src={planImage} alt={`${name} floor plan drawing`} fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-contain p-6" />
        ) : null}

        {held?.finish.swatch && (
          <div className="absolute bottom-3 right-3 w-[38%] max-w-[13rem] overflow-hidden rounded-xl border border-white/70 bg-paper shadow-xl">
            <div className="relative aspect-square">
              <Image src={held.finish.swatch} alt="" fill sizes="13rem" className="object-cover" />
            </div>
            <p className="px-3 py-2 text-[0.8rem] leading-tight text-ink">
              <span className="block text-muted">{held.group.label}</span>
              <span className="font-medium">{held.finish.label}</span>
            </p>
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-[0.8rem] text-muted">
        {photo
          ? `${photo.caption ? `${photo.caption} — ` : ""}${builder}'s photo of this model, as built. Your finishes are shown on the sample card.`
          : `${builder} has not published a photo of this room for this model. Your finishes are shown on the sample cards.`}
      </figcaption>

      {chosen.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {chosen.map(({ group, finish }) => (
            <li
              key={group.id}
              className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-[0.8rem] text-ink-soft"
            >
              <Chip finish={finish} />
              <span>
                <span className="text-muted">{group.label}:</span> {finish.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

function Chip({ finish, size = "size-6" }: { finish: Finish; size?: string }) {
  return (
    <span
      className={cx("relative shrink-0 overflow-hidden rounded-full border border-line", size)}
      style={{ backgroundColor: finish.color }}
      aria-hidden
    >
      {finish.swatch && <Image src={finish.swatch} alt="" fill sizes="2rem" className="object-cover" />}
    </span>
  );
}

function GroupPicker({
  group,
  picked,
  onPick,
}: {
  group: Group;
  picked?: string;
  onPick: (group: Group, finish: Finish | null) => void;
}) {
  const current = group.finishes.find((f) => f.id === picked);
  return (
    <section className="border-b border-line pb-7 pt-1 [&+&]:pt-7">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-[1.35rem] tracking-tight text-ink">{group.label}</h2>
        <p className="text-[0.85rem] text-muted">
          {current ? current.label : picked === "none" ? "None" : "Pick one"}
        </p>
      </div>
      {group.note && <p className="mt-1 text-[0.85rem] leading-relaxed text-muted">{group.note}</p>}

      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {group.finishes.map((finish) => {
          const on = finish.id === picked;
          return (
            <button
              key={finish.id}
              type="button"
              onClick={() => onPick(group, finish)}
              aria-pressed={on}
              className="group text-left"
            >
              <span
                className={cx(
                  "relative block aspect-square overflow-hidden rounded-xl border-2 transition-all",
                  on ? "border-ink shadow-md" : "border-transparent ring-1 ring-line group-hover:ring-ink",
                )}
                style={{ backgroundColor: finish.color }}
              >
                {finish.swatch && (
                  <Image src={finish.swatch} alt="" fill sizes="(min-width: 640px) 9rem, 30vw" className="object-cover" />
                )}
                {on && (
                  <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-ink text-paper">
                    <Icon.Check className="size-3.5" />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block text-[0.85rem] font-medium leading-tight text-ink">{finish.label}</span>
              {(finish.tier === "upgrade" || finish.tag) && (
                <span className="mt-0.5 block text-[0.72rem] leading-tight text-muted">
                  {[finish.tier === "upgrade" ? "Upgrade" : undefined, finish.tag].filter(Boolean).join(" · ")}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {group.optional && (
        <button
          type="button"
          onClick={() => onPick(group, null)}
          aria-pressed={picked === "none"}
          className={cx(
            "mt-3 rounded-full border px-4 py-1.5 text-[0.8rem] transition-colors",
            picked === "none" ? "border-ink bg-ink text-paper" : "border-line-strong text-ink-soft hover:border-ink",
          )}
        >
          No {group.label.toLowerCase()}
        </button>
      )}
    </section>
  );
}

function StepNav({
  back,
  next,
  nextLabel,
  progress,
}: {
  back?: () => void;
  next: () => void;
  nextLabel: string;
  progress: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
      {back && (
        <button type="button" onClick={back} className={buttonStyles.outline}>
          Back
        </button>
      )}
      <button type="button" onClick={next} className={cx(buttonStyles.primary, "flex-1 sm:flex-none")}>
        {nextLabel}
        <Icon.Arrow className="size-4" />
      </button>
      <span className="hidden text-[0.85rem] text-muted sm:inline">{progress}</span>
    </div>
  );
}

function Review({
  slug,
  name,
  palette,
  picks,
  photos,
  onEdit,
}: {
  slug: string;
  name: string;
  palette: Palette;
  picks: Picks;
  photos: StagePhoto[];
  onEdit: (stepIndex: number) => void;
}) {
  const [state, action, pending] = useActionState(sendBuild, EMPTY_CUSTOMIZER_STATE);
  const errors = state.fieldErrors ?? {};
  const was = state.values ?? {};
  const build = useMemo(() => JSON.stringify(picks), [picks]);
  const { done, total } = pickCount(palette, picks);
  const exterior = photos.find((p) => p.kind === "exterior") ?? photos[0];
  const field =
    "w-full rounded-xl border border-line-strong bg-paper px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none";

  return (
    <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-12">
      <div>
        {exterior && (
          <div className="relative mb-6 aspect-[16/9] overflow-hidden rounded-card border border-line bg-surface-2">
            <Image src={exterior.src} alt={`The ${name}`} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
        )}
        <h2 className="font-display text-[1.6rem] tracking-tight text-ink">Your {name}</h2>
        <p className="mt-1 text-[0.9rem] text-muted">
          {done === total
            ? "Every finish picked."
            : `${done} of ${total} picked. Anything left open, we'll go over with you on the call.`}
        </p>

        <div className="mt-5 space-y-6">
          {palette.steps.map((step, i) => (
            <div key={step.id}>
              <div className="flex items-baseline justify-between">
                <h3 className="text-[0.8rem] font-medium uppercase tracking-[0.14em] text-muted">{step.label}</h3>
                <button type="button" onClick={() => onEdit(i)} className="text-[0.85rem] font-medium text-ink underline-offset-4 hover:underline">
                  Change
                </button>
              </div>
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
                {step.groups.map((group) => {
                  const id = picks[group.id];
                  const finish = group.finishes.find((f) => f.id === id);
                  return (
                    <li key={group.id} className="flex items-center gap-3 px-4 py-2.5">
                      {finish ? <Chip finish={finish} size="size-8" /> : <span className="size-8 shrink-0 rounded-full border border-dashed border-line-strong" aria-hidden />}
                      <span className="flex-1 text-[0.9rem] text-muted">{group.label}</span>
                      <span className={cx("text-right text-[0.9rem]", finish ? "font-medium text-ink" : "text-muted")}>
                        {finish ? finish.label : id === "none" ? "None" : "Not picked yet"}
                        {finish?.tier === "upgrade" && <span className="block text-[0.72rem] font-normal text-muted">Upgrade</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-6 text-[0.8rem] leading-relaxed text-muted">
          From the {palette.name} ({palette.read}). {palette.caveat}
        </p>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <form action={action} noValidate className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <input type="hidden" name="home" value={slug} readOnly />
          <input type="hidden" name="build" value={build} readOnly />
          <LeadContext />

          <h2 className="font-display text-[1.5rem] tracking-tight text-ink">Get a price on your build</h2>
          <p className="mt-2 text-[0.9rem] leading-relaxed text-muted">
            Send it to us and we&rsquo;ll call you to go over it and price the home as you designed it. Nothing is ordered
            until you say so.
          </p>

          <div className="mt-6 space-y-4">
            <Field label="Your name" error={errors.name}>
              <input name="name" autoComplete="name" defaultValue={was.name} className={field} required />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={was.phone} className={field} required />
            </Field>
            <Field label="Email (optional)" error={errors.email}>
              <input name="email" type="email" autoComplete="email" defaultValue={was.email} className={field} />
            </Field>
            <Field label="Anything else you want on it? (optional)">
              <textarea
                name="message"
                rows={3}
                defaultValue={was.message}
                placeholder="A porch, a bigger shower, a fireplace…"
                className={field}
              />
            </Field>
          </div>

          {state.status === "error" && state.message && (
            <p role="alert" className="mt-4 text-[0.9rem] text-ember">
              {state.message}
            </p>
          )}

          <button type="submit" disabled={pending} className={cx(buttonStyles.primary, "mt-6 w-full !py-3.5")}>
            {pending ? "Sending…" : "Send my build"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.85rem] font-medium text-ink-soft">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[0.8rem] text-ember">{error}</span>}
    </label>
  );
}
