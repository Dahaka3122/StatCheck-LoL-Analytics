import { championIcon, itemIcon } from "../ddragon";
import { arenaFormatLabel, isArena, ordinal } from "../modes";
import type { MatchSummary, ParticipantSummary, TeamSummary } from "../types";

const ROLE_LABEL: Record<string, string> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "ADC",
  UTILITY: "Support",
};

const fmt = (n: number) => n.toLocaleString("en-US");
const fmtGold = (g: number) => `${(g / 1000).toFixed(1)}k`;

function isNavigablePlayer(p: ParticipantSummary): boolean {
  if (p.isSelf) return false;
  const name = p.name.trim();
  const tag = p.tag.trim();
  if (!name || name === "Unknown" || !tag) return false;
  return name.length >= 3 && name.length <= 16 && tag.length >= 2 && tag.length <= 5;
}

interface Props {
  match: MatchSummary;
  version: string;
  onSelectPlayer?: (name: string, tag: string) => void;
}

export function MatchDetails({ match, version, onSelectPlayer }: Props) {
  // Bars are scaled to the highest damage in the whole game so teams are comparable.
  const maxDamage = Math.max(1, ...match.participants.map((p) => p.damage));
  const arena = isArena(match.gameMode, match.queueId);
  const teamsWithPlayers = match.teams.map((team) => ({
    team,
    players: match.participants.filter((p) => p.teamId === team.teamId),
  }));
  const formatSummary = arena
    ? arenaFormatLabel(
        match.teams.length,
        teamsWithPlayers.map((entry) => entry.players.length),
      )
    : null;

  return (
    <div className="space-y-2.5" role="region" aria-label="Match details">
      {formatSummary && <p className="text-[11px] font-semibold text-muted">{formatSummary}</p>}
      {teamsWithPlayers.map(({ team, players }) => (
        <TeamTable
          key={team.teamId}
          team={team}
          players={players}
          maxDamage={maxDamage}
          version={version}
          arena={arena}
          onSelectPlayer={onSelectPlayer}
        />
      ))}
    </div>
  );
}

interface TeamTableProps {
  team: TeamSummary;
  players: ParticipantSummary[];
  maxDamage: number;
  version: string;
  arena: boolean;
  onSelectPlayer?: (name: string, tag: string) => void;
}

function TeamTable({ team, players, maxDamage, version, arena, onSelectPlayer }: TeamTableProps) {
  // In Arena each table is a duo (2x8) or trio (3x6), headed by where the team finished. Elsewhere it is a team.
  const heading = arena && team.placement != null ? `${ordinal(team.placement)} place` : team.win ? "Victory" : "Defeat";

  return (
    <div className="overflow-x-auto">
      <table className={`w-full table-fixed border-collapse text-left text-[11px] ${arena ? "min-w-[38rem]" : "min-w-[44rem]"}`}>
        <caption className="pb-1 text-left text-[11.5px]">
          <span className={`font-bold ${team.win ? "text-victory-text" : "text-defeat-text"}`}>{heading}</span>
          <span className="ml-2 text-muted">
            {team.kills} / {team.deaths} / {team.assists} · {fmtGold(team.gold)} gold · {fmt(team.damage)} dmg
          </span>
        </caption>
        {arena ? (
          <colgroup>
            <col className="w-[24%]" />
            <col className="w-[19%]" />
            <col className="w-[21%]" />
            <col className="w-[10%]" />
            <col className="w-[26%]" />
          </colgroup>
        ) : (
          <colgroup>
            <col className="w-[22%]" />
            <col className="w-[16%]" />
            <col className="w-[18%]" />
            <col className="w-[7%]" />
            <col className="w-[7%]" />
            <col className="w-[8%]" />
            <col className="w-[22%]" />
          </colgroup>
        )}
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="px-1 py-1 font-semibold">Player</th>
            <th scope="col" className="px-1.5 py-1 font-semibold">KDA</th>
            <th scope="col" className="px-1.5 py-1 font-semibold">Damage</th>
            {!arena && <th scope="col" className="px-1.5 py-1 font-semibold">CS</th>}
            {!arena && <th scope="col" className="px-1.5 py-1 font-semibold">Vision</th>}
            <th scope="col" className="px-1.5 py-1 font-semibold">Gold</th>
            <th scope="col" className="px-1.5 py-1 font-semibold">Items</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => (
            <tr
              key={`${p.name}-${p.tag}-${i}`}
              aria-current={p.isSelf ? "true" : undefined}
              className={`border-b border-line last:border-b-0 ${p.isSelf ? "bg-self-row" : ""}`}
            >
              <td className="px-1 py-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <img
                    src={championIcon(version, p.championName)}
                    alt={p.championName}
                    className="h-[26px] w-[26px] shrink-0 rounded bg-recessed object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    {onSelectPlayer && isNavigablePlayer(p) ? (
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(p.name.trim(), p.tag.trim())}
                        title={`View ${p.name.trim()}#${p.tag.trim()}`}
                        className="block max-w-full cursor-pointer truncate text-left font-semibold text-ink transition hover:text-brand hover:underline focus-visible:text-brand focus-visible:underline focus-visible:outline-none"
                      >
                        {p.name}
                      </button>
                    ) : (
                      <p className={`max-w-full truncate font-semibold ${p.isSelf ? "font-bold text-gold" : "text-ink"}`}>
                        {p.name}
                      </p>
                    )}
                    <p className="truncate text-[9.5px] text-muted">{ROLE_LABEL[p.role] ?? p.championName}</p>
                  </div>
                </div>
              </td>
              <td className="px-1.5 py-1 whitespace-nowrap text-ink">
                {p.kills}/{p.deaths}/{p.assists}
                <span className="ml-1 text-muted">({p.kda.toFixed(2)})</span>
              </td>
              <td className="px-1.5 py-1">
                <div className="w-24 max-w-full">
                  <p className="text-ink">
                    {fmt(p.damage)} <span className="text-muted">({p.damageShare}%)</span>
                  </p>
                  <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-recessed" aria-hidden>
                    <div
                      className={`h-full rounded-full ${team.win ? "bg-victory" : "bg-defeat"}`}
                      style={{ width: `${(p.damage / maxDamage) * 100}%` }}
                    />
                  </div>
                </div>
              </td>
              {!arena && <td className="px-1.5 py-1 whitespace-nowrap text-ink-2">{p.cs}</td>}
              {!arena && <td className="px-1.5 py-1 whitespace-nowrap text-ink-2">{p.visionScore}</td>}
              <td className="px-1.5 py-1 whitespace-nowrap text-ink-2">{fmtGold(p.gold)}</td>
              {/* Fixed-size slots never shrink on narrow viewports. */}
              <td className="px-1.5 py-1">
                <div className="flex w-max gap-0.5">
                  {p.items.map((id, idx) => (
                    <span
                      key={idx}
                      className={`h-[18px] w-[18px] shrink-0 overflow-hidden rounded bg-recessed ${
                        id === 0 ? "opacity-55" : ""
                      }`}
                    >
                      {id !== 0 && <img src={itemIcon(version, id)} alt={`Item ${id}`} className="h-full w-full" />}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
