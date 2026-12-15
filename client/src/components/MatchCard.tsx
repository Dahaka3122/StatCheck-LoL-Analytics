import { useState } from "react";
import { championIcon, itemIcon } from "../ddragon";
import { formatDuration, timeAgo } from "../format";
import { isArena, matchModeLabel, ordinal } from "../modes";
import type { MatchSummary } from "../types";
import { ChevronDownIcon, ChevronUpIcon } from "./Icons";
import { MatchDetails } from "./MatchDetails";

interface Props {
  match: MatchSummary;
  version: string;
  now?: number;
  onSelectPlayer?: (name: string, tag: string) => void;
}

export function MatchCard({ match: m, version, now, onSelectPlayer }: Props) {
  const [open, setOpen] = useState(false);
  const tone = m.win
    ? "bg-victory-row shadow-[inset_3px_0_0_var(--color-victory)]"
    : "bg-defeat-row shadow-[inset_3px_0_0_var(--color-defeat)]";
  const detailsId = `details-${m.matchId}`;
  const arena = isArena(m.gameMode, m.queueId);

  const self = m.participants.find((p) => p.isSelf);
  const team = self && m.teams.find((t) => t.teamId === self.teamId);
  const kp = team && team.kills > 0 ? Math.round(((m.kills + m.assists) / team.kills) * 100) : null;

  return (
    <li className={`overflow-hidden rounded ${tone}`}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-2.5 pl-[13px] pr-2.5">
        <div className="w-[88px] shrink-0 text-[11px] leading-[1.35]">
          <p className={`text-xs font-extrabold ${m.win ? "text-victory-text" : "text-defeat-text"}`}>
            {m.win ? "Victory" : "Defeat"}
          </p>
          <p className="font-semibold text-ink">{matchModeLabel(m.queueId, m.gameMode)}</p>
          {arena && m.placement != null && (
            <span className="mt-0.5 inline-block rounded bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold text-gold">
              {ordinal(m.placement)} place
            </span>
          )}
          <p className="text-muted">
            <span>{timeAgo(m.playedAt, now)}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatDuration(m.durationSec)}</span>
          </p>
        </div>

        <div className="relative shrink-0">
          <img
            src={championIcon(version, m.championName)}
            alt={m.championName}
            className="h-[38px] w-[38px] rounded-[6px] bg-recessed object-cover"
          />
          <span className="absolute -bottom-1 -right-1 rounded border border-line bg-surface px-1 text-[9px] font-bold text-ink">
            {m.champLevel}
          </span>
        </div>

        <div className="w-24 shrink-0 text-center">
          <p className="text-sm font-extrabold text-ink">
            {m.kills} / <span className="text-defeat-text">{m.deaths}</span> / {m.assists}
          </p>
          <p className="mt-0.5 text-[10.5px] text-ink-2">
            <span>{m.kda.toFixed(2)} KDA</span>
            {kp !== null && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{kp}% KP</span>
              </>
            )}
          </p>
        </div>

        <div className="hidden w-32 shrink-0 text-[11px] leading-[1.38] text-ink-2 sm:block">
          {/* Arena has no minions or wards, so CS and vision would always read 0. */}
          {!arena && (
            <>
              <p className="font-semibold text-ink">
                {m.cs} CS ({m.csPerMin.toFixed(1)}/min)
              </p>
              <p>Vision {m.visionScore}</p>
            </>
          )}
          <p>{m.damage.toLocaleString("en-US")} dmg</p>
          {arena && <p className="font-semibold text-ink">{(m.gold / 1000).toFixed(1)}k gold</p>}
        </div>

        {/* Fixed-size 2x3 inventory + centered trinket slot prevent wrap overlap across widths. */}
        <ul
          className="ml-auto grid shrink-0 grid-cols-[repeat(3,20px)_20px] grid-rows-2 items-center gap-0.5"
          aria-label="Items"
        >
          {m.items.map((id, i) => (
            <li
              key={i}
              className={`h-5 w-5 shrink-0 overflow-hidden rounded bg-recessed ${
                i === 6 ? "col-start-4 row-span-2 ml-0.5 ring-1 ring-inset ring-brand/60" : ""
              } ${id === 0 ? "opacity-60" : ""}`}
            >
              {id !== 0 && <img src={itemIcon(version, id)} alt={`Item ${id}`} className="h-full w-full" />}
            </li>
          ))}
        </ul>

        <button
          type="button"
          aria-label={open ? "Hide details" : "Details"}
          title={open ? "Hide details" : "Show details"}
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((o) => !o)}
          className="flex h-[42px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded bg-ink/[0.08] text-ink-2 transition hover:bg-ink/[0.15] hover:text-ink"
        >
          {open ? <ChevronUpIcon /> : <ChevronDownIcon />}
        </button>
      </div>

      {open && (
        <div id={detailsId} className="ml-[3px] border-t border-line bg-surface px-2.5 py-2.5">
          <MatchDetails match={m} version={version} onSelectPlayer={onSelectPlayer} />
        </div>
      )}
    </li>
  );
}
