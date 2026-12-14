import { useState } from "react";
import { rankedEmblemIcon } from "../ddragon";
import { formatTier } from "../format";
import type { RankedInfo } from "../types";

const QUEUES: { queue: RankedInfo["queue"]; label: string }[] = [
  { queue: "SOLO", label: "Ranked Solo/Duo" },
  { queue: "FLEX", label: "Ranked Flex" },
];

function RankEmblem({ tier, label }: { tier: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const src = rankedEmblemIcon(tier);
  if (!src || failed) return null;

  return (
    <img
      src={src}
      alt={`${label} emblem`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="-my-1 h-[52px] w-[52px] shrink-0 object-contain"
    />
  );
}

export function RankedCard({ ranked }: { ranked: RankedInfo[] }) {
  if (ranked.length === 0) {
    return (
      <section className="px-4 py-3.5 md:col-span-2">
        <h2 className="text-xs font-bold text-ink-2">Ranked</h2>
        <p className="mt-2 text-sm text-muted">Unranked this season</p>
      </section>
    );
  }

  return (
    <section className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 md:col-span-2">
      {QUEUES.map(({ queue, label }) => {
        const entry = ranked.find((r) => r.queue === queue);
        return (
          <div key={queue} className="flex flex-col justify-between px-4 py-3.5">
            {entry ? (
              <>
                <div>
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <h2 className="text-xs font-bold text-ink-2">{label}</h2>
                    <span className="text-xs">
                      <span className="font-bold text-ink">{entry.winrate}%</span>{" "}
                      <span className="text-muted">WR</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[17px] font-extrabold tracking-tight text-ink">
                        {formatTier(entry.tier, entry.rank)}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-2">
                        <strong className="font-bold text-ink">{entry.lp} LP</strong> · {entry.wins}W{" "}
                        {entry.losses}L
                      </p>
                    </div>
                    <RankEmblem key={entry.tier} tier={entry.tier} label={formatTier(entry.tier, entry.rank)} />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="flex h-1 overflow-hidden rounded-full bg-defeat" aria-hidden>
                    <div className="h-full bg-victory" style={{ width: `${entry.winrate}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted">
                    <span>{entry.wins} Wins</span>
                    <span>{entry.losses} Losses</span>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <h2 className="mb-2 text-xs font-bold text-ink-2">{label}</h2>
                <p className="text-sm text-muted">Unranked</p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
