import { useState, type ReactNode } from "react";
import { ARENA_QUEUE_IDS, isArena, matchModeLabel } from "../modes";
import type { MatchSummary } from "../types";
import { MatchCard } from "./MatchCard";

export type QueueFilterValue = "ALL" | "Ranked Solo" | "Ranked Flex" | "Ranked 5s" | "ARAM" | "Arena";

export const QUEUE_TABS: { value: QueueFilterValue; label: string; queueId?: number | readonly number[] }[] = [
  { value: "ALL", label: "All" },
  { value: "Ranked Solo", label: "Ranked Solo", queueId: 420 },
  { value: "Ranked Flex", label: "Ranked Flex", queueId: 440 },
  { value: "Ranked 5s", label: "Ranked 5s", queueId: 710 },
  { value: "ARAM", label: "ARAM", queueId: [450, 2400] },
  { value: "Arena", label: "Arena", queueId: ARENA_QUEUE_IDS },
];

function matchesQueueTab(match: MatchSummary, tab: QueueFilterValue): boolean {
  if (tab === "ALL") return true;
  const label = matchModeLabel(match.queueId, match.gameMode);
  if (tab === "ARAM") {
    return match.queueId === 450 || match.queueId === 2400 || label === "ARAM" || label === "ARAM: Mayhem";
  }
  if (tab === "Arena") {
    return isArena(match.gameMode, match.queueId) || label === "Arena" || label === "Arena 3x6";
  }
  return label === tab;
}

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
  queueFilter,
  onQueueFilterChange,
  loadingMatches = false,
  hasAnyMatches,
  onSelectPlayer,
  children,
}: {
  matches: MatchSummary[];
  version: string;
  queueFilter?: QueueFilterValue;
  onQueueFilterChange?: (queue: QueueFilterValue) => void;
  loadingMatches?: boolean;
  hasAnyMatches?: boolean;
  onSelectPlayer?: (name: string, tag: string) => void;
  children?: ReactNode;
}) {
  const isControlled = onQueueFilterChange !== undefined;
  const [localQueueFilter, setLocalQueueFilter] = useState<QueueFilterValue>("ALL");
  const activeQueue = isControlled ? (queueFilter ?? "ALL") : localQueueFilter;
  const setActiveQueue = isControlled ? onQueueFilterChange : setLocalQueueFilter;
  const activeLabel = QUEUE_TABS.find((t) => t.value === activeQueue)?.label ?? activeQueue;

  const [champQuery, setChampQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const wins = matches.filter((m) => m.win).length;
  const losses = matches.length - wins;
  const winrate = matches.length > 0 ? Math.round((wins / matches.length) * 100) : 0;

  const normalizedChamp = champQuery.trim().toLowerCase();
  const filtered = matches.filter((m) => {
    if (!isControlled && !matchesQueueTab(m, activeQueue)) {
      return false;
    }
    if (normalizedChamp && !m.championName.toLowerCase().includes(normalizedChamp)) return false;
    if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
    return true;
  });

  function resetFilters() {
    if (!isControlled) setLocalQueueFilter("ALL");
    setChampQuery("");
    setRoleFilter("ALL");
  }

  const showFilters = (hasAnyMatches ?? matches.length > 0) || activeQueue !== "ALL" || loadingMatches;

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

      {showFilters && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-line">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter by queue">
            {QUEUE_TABS.map((tab) => {
              const active = activeQueue === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveQueue(tab.value)}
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

      {loadingMatches && matches.length === 0 ? (
        <p role="status" className="py-4 text-center text-xs text-muted">
          Loading {activeLabel} matches...
        </p>
      ) : matches.length === 0 ? (
        activeQueue === "ALL" ? (
          <p className="text-sm text-muted">No recent matches</p>
        ) : (
          <p className="py-4 text-center text-xs text-muted">No {activeLabel} matches found.</p>
        )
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
            <MatchCard key={m.matchId} match={m} version={version} onSelectPlayer={onSelectPlayer} />
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}
