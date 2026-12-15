import { queueName } from "./format";

// Riot's internal game-mode codes. Used when a queue id isn't in format.ts's table,
// so a brand-new queue still shows "Arena" instead of "CHERRY".
const GAME_MODE_NAMES: Record<string, string> = {
  CLASSIC: "Summoner's Rift",
  ARAM: "ARAM",
  CHERRY: "Arena",
  URF: "URF",
  ARURF: "ARURF",
  ONEFORALL: "One for All",
  NEXUSBLITZ: "Nexus Blitz",
  ULTBOOK: "Ultimate Spellbook",
};

/** Human-readable mode: known queue id first, then the game-mode code, then the raw code. */
export function matchModeLabel(queueId: number, gameMode: string): string {
  const byQueue = queueName(queueId, gameMode);
  // queueName() returns gameMode itself when it doesn't know the queue id.
  if (byQueue !== gameMode) return byQueue;
  return GAME_MODE_NAMES[gameMode] ?? gameMode;
}

export const ARENA_QUEUE_IDS = [1700, 1710, 1750] as const;

export const isArena = (gameMode: string, queueId?: number): boolean =>
  gameMode === "CHERRY" || (queueId !== undefined && (ARENA_QUEUE_IDS as readonly number[]).includes(queueId));

export function arenaFormatLabel(teamsCount: number, teamSizes: number[]): string | null {
  if (teamsCount < 4 || teamSizes.length !== teamsCount) return null;
  const perTeam = teamSizes[0];
  if (!perTeam || !teamSizes.every((size) => size === perTeam)) return null;
  if (perTeam === 3 && teamsCount === 6) return "Arena 3x6 · 6 teams · 3 players per team";
  if (perTeam === 2 && teamsCount === 8) return "Arena 2x8 · 8 teams · 2 players per team";
  if (perTeam === 2 && teamsCount === 4) return "Arena 2x4 · 4 teams · 2 players per team";
  return null;
}

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 22 -> "22nd" */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}
