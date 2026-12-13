import { championIcon, type DDragon } from "../ddragon";
import { formatPoints } from "../format";
import type { MasteryInfo } from "../types";

export function MasteryList({ mastery, dd }: { mastery: MasteryInfo[]; dd: DDragon }) {
  const maxPoints = Math.max(1, ...mastery.map((m) => m.points));

  return (
    <section className="border-t border-line px-4 py-3.5 md:border-l md:border-t-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-bold text-ink-2">Top mastery</h2>
        {mastery.length > 0 && <span className="text-xs font-bold text-ink">Top {mastery.length}</span>}
      </div>

      {mastery.length === 0 ? (
        <p className="text-sm text-muted">No mastery data</p>
      ) : (
        <ul className="space-y-2">
          {mastery.map((m) => {
            const name = dd.championById[m.championId];
            return (
              <li key={m.championId} className="flex items-center gap-2">
                {name ? (
                  <img
                    src={championIcon(dd.version, name)}
                    alt={name}
                    className="h-[26px] w-[26px] shrink-0 rounded bg-recessed object-cover"
                  />
                ) : (
                  <div className="h-[26px] w-[26px] shrink-0 rounded bg-recessed" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-1.5 text-xs">
                    <span className="truncate font-semibold text-ink">
                      {name ?? `Champion ${m.championId}`} · M{m.level}
                    </span>
                    <span className="shrink-0 font-bold text-gold">{formatPoints(m.points)}</span>
                  </div>
                  <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-recessed" aria-hidden>
                    <div
                      className="h-full rounded-full bg-gold"
                      style={{ width: `${Math.round((m.points / maxPoints) * 100)}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
