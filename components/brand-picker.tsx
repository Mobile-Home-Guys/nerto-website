import { cx } from "./ui";
import { brandOf, brands, type BrandId, type Listing } from "@/lib/homes";

/**
 * "Shop by brand" — all homes, or one maker's. The first choice on
 * `/listings`, above the sizes.
 *
 * A brand with no homes is not rendered, and with fewer than two there is
 * nothing to choose between, so the row goes. The counts are the homes
 * really in the catalogue, not the filtered result: they say how big each
 * brand's range is, and do not move as the other filters do.
 */
export function BrandPicker({
  from,
  active,
  onSelect,
  className,
}: {
  from: Listing[];
  active: BrandId | null;
  onSelect: (id: BrandId | null) => void;
  className?: string;
}) {
  const present = brands
    .map((b) => ({ ...b, count: from.filter((l) => brandOf(l)?.id === b.id).length }))
    .filter((b) => b.count > 0);
  if (present.length < 2) return null;

  const choices: { id: BrandId | null; label: string; count: number }[] = [
    { id: null, label: "All homes", count: from.length },
    ...present,
  ];

  return (
    <div role="group" aria-labelledby="brand-picker" className={className}>
      <h2 id="brand-picker" className="eyebrow">
        Shop by brand
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        {choices.map((c) => {
          const selected = active === c.id;
          return (
            <button
              key={c.id ?? "all"}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(c.id)}
              className={cx(
                "flex items-baseline justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-200 sm:flex-1",
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line-strong bg-paper text-ink hover:border-ink",
              )}
            >
              <span className="text-sm font-semibold sm:whitespace-nowrap md:text-base">
                {c.label}
              </span>
              <span
                className={cx("font-mono text-xs", selected ? "text-paper/70" : "text-muted")}
              >
                {c.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
