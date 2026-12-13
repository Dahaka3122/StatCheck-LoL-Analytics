import { useState } from "react";
import { compareMatches, type MatchAverages } from "../comparison";
import { matchModeLabel } from "../modes";
import type { MatchSummary } from "../types";

const metrics: {
  key: keyof Pick<MatchAverages, "winrate" | "csPerMin" | "vision" | "killParticipation" | "damageShare">;
  label: string;
  percent?: boolean;
}[] = [
  { key: "winrate", label: "Win rate", percent: true },
  { key: "csPerMin", label: "CS/min" },
  { key: "vision", label: "Vision score" },
  { key: "killParticipation", label: "Kill participation", percent: true },
  { key: "damageShare", label: "Damage share", percent: true },
];

const display = (value: number | null, percent = false) =>
  value === null ? "N/A" : `${value.toFixed(1)}${percent ? "%" : ""}`;

function deltaBadgeClass(value: number | null): string {
  if (value === null || value === 0) return "text-xs font-semibold text-muted";
  if (value > 0) {
    return "inline-block rounded bg-positive-soft px-1.5 py-0.5 text-[11.5px] font-bold text-positive whitespace-nowrap";
  }
  return "inline-block rounded bg-negative-soft px-1.5 py-0.5 text-[11.5px] font-bold text-negative whitespace-nowrap";
}

export function MatchComparison({ matches }: { matches: MatchSummary[] }) {
  const ordered = [...matches].sort((a, b) => b.playedAt - a.playedAt);
  const queues = ordered.filter((m, i) => ordered.findIndex((candidate) => candidate.queueId === m.queueId) === i);
  const [selected, setSelected] = useState<number>();
  const queueId = queues.find((m) => m.queueId === selected)?.queueId ?? queues[0]?.queueId;
  const comparison = queueId === undefined ? null : compareMatches(matches, queueId);

  return (
    <section aria-labelledby="comparison-heading" className="border-b border-line bg-surface px-5 py-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 id="comparison-heading" className="text-[15px] font-bold text-ink">
            Recent performance
          </h2>
          {comparison && (
            <span className="text-xs text-muted">
              Latest {comparison.recent.count} vs previous {comparison.previous.count} matches in this queue, within
              the loaded history.{" "}
              {comparison.omitted ? "The oldest match is excluded to keep both groups equal." : ""}
            </span>
          )}
        </div>
        {queues.length > 0 && (
          <select
            aria-label="Comparison queue"
            value={queueId}
            onChange={(event) => setSelected(Number(event.target.value))}
            className="h-[30px] cursor-pointer rounded-[6px] border border-line bg-recessed px-2.5 text-xs font-semibold text-ink outline-none"
          >
            {queues.map((m) => (
              <option key={m.queueId} value={m.queueId}>
                {matchModeLabel(m.queueId, m.gameMode)} ({m.queueId})
              </option>
            ))}
          </select>
        )}
      </div>

      {!comparison ? (
        <p className="text-sm text-muted">
          At least two matches in the same queue are needed to compare performance.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <caption className="sr-only">Comparison of recent and previous matches</caption>
              <thead>
                <tr className="border-b border-line text-[11.5px] font-semibold text-muted">
                  <th scope="col" className="py-1.5 pr-2 text-left font-semibold">
                    Metric
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Latest {comparison.recent.count}
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Previous {comparison.previous.count}
                  </th>
                  <th scope="col" className="py-1.5 pl-2 text-right font-semibold">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line text-ink-2">
                  <th scope="row" className="py-1.5 pr-2 text-left font-semibold text-ink">
                    Wins / losses
                  </th>
                  <td className="px-2 py-1.5 text-right font-bold text-ink">
                    {comparison.recent.wins}W / {comparison.recent.losses}L
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    {comparison.previous.wins}W / {comparison.previous.losses}L
                  </td>
                  <td className="py-1.5 pl-2 text-right">
                    <span className="text-xs font-semibold text-muted">N/A</span>
                  </td>
                </tr>
                {metrics.map(({ key, label, percent }) => {
                  const recent = comparison.recent[key];
                  const previous = comparison.previous[key];
                  const delta = recent === null || previous === null ? null : recent - previous;
                  const rounded = delta === null ? null : Number(delta.toFixed(1));
                  const normalized = rounded === 0 ? 0 : rounded;
                  const text =
                    normalized === null
                      ? "N/A"
                      : `${normalized > 0 ? "+" : ""}${normalized.toFixed(1)}${percent ? " pp" : ""}`;
                  return (
                    <tr key={key} className="border-b border-line text-ink-2 last:border-b-0">
                      <th scope="row" className="py-1.5 pr-2 text-left font-semibold text-ink">
                        {label}
                      </th>
                      <td className="px-2 py-1.5 text-right font-bold text-ink">{display(recent, percent)}</td>
                      <td className="px-2 py-1.5 text-right">{display(previous, percent)}</td>
                      <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                        <span className={deltaBadgeClass(normalized)}>{text}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
            Per-match averages. Kill participation = (kills + assists) / team kills. Damage share = champion damage /
            team champion damage. Missing shares and zero denominators are excluded from averages. CS/min and vision are
            N/A in Arena. Different roles, champions, and match lengths affect results. This is a small sample, not a
            skill rating.
          </p>
        </>
      )}
    </section>
  );
}
