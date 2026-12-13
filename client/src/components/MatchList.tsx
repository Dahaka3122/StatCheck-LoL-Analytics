import { useState, type ReactNode } from "react";
import { matchModeLabel } from "../modes";
import type { MatchSummary } from "../types";
import { MatchCard } from "./MatchCard";

const QUEUE_TABS: { value: string; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "Ranked Solo", label: "Ranked Solo" },
  { value: "Ranked Flex", label: "Ranked Flex" },
  { value: "ARAM", label: "ARAM" },
  { value: "Arena", label: "Arena" },
];

const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "ALL", label: "All roles" },
  { value: "TOP", label: "Top" },
  { value: "JUNGLE", label: "Jungle" },
  { value: "MIDDLE", label: "Mid" },
  { value: "BOTTOM", label: "ADC" },
  { value: "UTILITY", label: "Support" },
];

export function MatchList({
  matches,
  version,
  children,
}: {
  matches: MatchSummary[];
  version: string;
  children?: ReactNode;
}) {
  const [queueFilter, setQueueFilter] = useState("ALL");
  const [champQuery, setChampQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const wins = matches.filter((m) => m.win).length;
  const losses = matches.length - wins;
  const winrate = matches.length > 0 ? Math.round((wins / matches.length) * 100) : 0;

  const normalizedChamp = champQuery.trim().toLowerCase();
  const filtered = matches.filter((m) => {
    if (queueFilter !== "ALL" && matchModeLabel(m.queueId, m.gameMode) !== queueFilter) return false;
    if (normalizedChamp && !m.championName.toLowerCase().includes(normalizedChamp)) return false;
    if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
    return true;
  });

  function resetFilters() {
    setQueueFilter("ALL");
    setChampQuery("");
    setRoleFilter("ALL");
  }

  return (
    <section className="bg-surface px-5 py-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-[15px] font-bold text-ink">Match history</h2>
        {matches.length > 0 && (
          <div className="flex items-center gap-2.5 text-xs text-ink-2">
            <p>
              Last {matches.length} · <span className="font-semibold text-victory-text">{wins}W</span>{" "}
              <span className="font-semibold text-defeat-text">{losses}L</span> ({winrate}%)
            </p>
            <div className="h-1 w-[68px] overflow-hidden rounded-full bg-defeat" aria-hidden>
              <div className="h-full bg-victory" style={{ width: `${winrate}%` }} />
            </div>
          </div>
        )}
      </div>

      {matches.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-line">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter by queue">
            {QUEUE_TABS.map((tab) => {
              const active = queueFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setQueueFilter(tab.value)}
                  className={`cursor-pointer border-b-2 px-2.5 pb-2 pt-1.5 text-xs font-semibold ${
                    active ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 pb-1.5">
            <input
              type="text"
              value={champQuery}
              onChange={(e) => setChampQuery(e.target.value)}
              placeholder="Champion..."
              aria-label="Filter by champion"
              className="h-7 w-28 rounded-[6px] border border-line bg-canvas px-2 text-[11.5px] text-ink outline-none placeholder:text-muted focus:border-brand"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="h-7 cursor-pointer rounded-[6px] border border-line bg-recessed px-2 text-[11.5px] font-semibold text-ink outline-none"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {matches.length === 0 ? (
        <p className="text-sm text-muted">No recent matches</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <p className="text-xs text-muted">No loaded matches match the selected filters.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="cursor-pointer text-xs font-semibold text-brand hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {filtered.map((m) => (
            <MatchCard key={m.matchId} match={m} version={version} />
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}
