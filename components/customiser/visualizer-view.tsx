"use client";

import { useEffect, useMemo, useState } from "react";
import {
  layersFor,
  visualizer,
  type SceneName,
  type VisualizerState,
} from "@/lib/customiser/visualizer";
import { cx } from "../ui";

const loaded = new Set<string>();
const load = (src: string) =>
  loaded.has(src)
    ? Promise.resolve()
    : new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => {
          loaded.add(src);
          resolve();
        };
        img.src = src;
      });

/**
 * Pine Grove's own visualizer renders, stacked as Pine Grove stacks them. The
 * picture changes only once every layer of the new choice has loaded, so a
 * half-built house is never shown.
 */
export function VisualizerView({
  scene,
  state,
  alt,
  className,
}: {
  scene: SceneName;
  state: VisualizerState;
  alt: string;
  className?: string;
}) {
  const target = useMemo(
    () => layersFor(scene, state).map((l) => l.src),
    [scene, state],
  );
  const [shown, setShown] = useState<string[]>([]);
  const busy = shown.join() !== target.join();

  useEffect(() => {
    let live = true;
    Promise.all(target.map(load)).then(() => live && setShown(target));
    return () => {
      live = false;
    };
  }, [target]);

  const { width, height } = visualizer[scene];
  return (
    <div
      role="img"
      aria-label={alt}
      className={cx("relative overflow-hidden bg-surface-2", className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {shown.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${i}:${src}`}
          src={src}
          alt=""
          className="absolute inset-0 h-full w-full"
        />
      ))}
      <div
        aria-hidden
        className={cx(
          "pointer-events-none absolute right-3 top-3 rounded-full bg-paper/90 px-3 py-1 text-xs text-muted transition-opacity",
          busy ? "opacity-100" : "opacity-0",
        )}
      >
        Loading…
      </div>
    </div>
  );
}

/** Pine Grove's option lists for the scene, with their own names and swatches. */
export function VisualizerOptions({
  scene,
  state,
  onChange,
}: {
  scene: SceneName;
  state: VisualizerState;
  onChange: (next: VisualizerState) => void;
}) {
  return (
    <div className="space-y-7">
      {visualizer[scene].groups.map((g) =>
        g.sets.map((set) => {
          const current = set.options.find((o) => o.value === state[set.id]);
          return (
            <fieldset key={set.id + set.label}>
              <legend className="text-xs font-medium uppercase tracking-[0.2em] text-muted">
                {set.label}
              </legend>
              <p className="mt-2 text-sm text-ink">
                {current?.label ?? (
                  <span className="text-muted">Not chosen from this list</span>
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {set.options.map((o) => {
                  const on = o.value === state[set.id];
                  return (
                    <button
                      key={o.value}
                      type="button"
                      title={o.label}
                      aria-label={o.label}
                      aria-pressed={on}
                      onClick={() => onChange({ ...state, [set.id]: o.value })}
                      className={cx(
                        "h-11 w-11 overflow-hidden rounded-full border-2 bg-surface-2 transition",
                        on
                          ? "border-ink ring-2 ring-ink/20"
                          : "border-line hover:border-line-strong",
                      )}
                    >
                      {o.thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={o.thumb}
                          alt=""
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-[0.6rem]">{o.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        }),
      )}
    </div>
  );
}
