import { championIcon, itemIcon } from "../ddragon";
import { isArena, ordinal } from "../modes";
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

interface Props {
  match: MatchSummary;
  version: string;
}

export function MatchDetails({ match, version }: Props) {
  // Bars are scaled to the highest damage in the whole game so teams are comparable.
  const maxDamage = Math.max(1, ...match.participants.map((p) => p.damage));
  const arena = isArena(match.gameMode);

  return (
    <div className="space-y-2.5" role="region" aria-label="Match details">
      {match.teams.map((team) => (
        <TeamTable
          key={team.teamId}
          team={team}
          players={match.participants.filter((p) => p.teamId === team.teamId)}
          maxDamage={maxDamage}
          version={version}
          arena={arena}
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
}

function TeamTable({ team, players, maxDamage, version, arena }: TeamTableProps) {
  // In Arena each table is a duo, headed by where the duo finished. Elsewhere it is a team.
  const heading = arena && team.placement != null ? `${ordinal(team.placement)} place` : team.win ? "Victory" : "Defeat";

  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse text-left text-[11px] ${arena ? "min-w-[30rem]" : "min-w-[38rem]"}`}>
        <caption className="pb-1 text-left text-[11.5px]">
          <span className={`font-bold ${team.win ? "text-victory-text" : "text-defeat-text"}`}>{heading}</span>
          <span className="ml-2 text-muted">
            {team.kills} / {team.deaths} / {team.assists} · {fmtGold(team.gold)} gold · {fmt(team.damage)} dmg
          </span>
        </caption>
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
                <div className="flex items-center gap-1.5">
                  <img
                    src={championIcon(version, p.championName)}
                    alt={p.championName}
                    className="h-[26px] w-[26px] shrink-0 rounded bg-recessed object-cover"
                  />
                  <div className="min-w-0">
                    <p className={`max-w-[96px] truncate font-semibold ${p.isSelf ? "font-bold text-gold" : "text-ink"}`}>
                      {p.name}
                    </p>
                    <p className="text-[9.5px] text-muted">{ROLE_LABEL[p.role] ?? p.championName}</p>
                  </div>
                </div>
              </td>
              <td className="px-1.5 py-1 whitespace-nowrap text-ink">
                {p.kills}/{p.deaths}/{p.assists}
                <span className="ml-1 text-muted">({p.kda.toFixed(2)})</span>
              </td>
              <td className="px-1.5 py-1">
                <div className="w-24">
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
              {!arena && <td className="px-1.5 py-1 text-ink-2">{p.cs}</td>}
              {!arena && <td className="px-1.5 py-1 text-ink-2">{p.visionScore}</td>}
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
