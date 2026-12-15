import type { Cache } from "../cache.js";
import { currentRequestSignal } from "../requestSignal.js";
import type { RiotClient } from "../riot/client.js";
import { createAbortError } from "../riot/rateLimiter.js";
import { regionalHostFor, type Platform, type RegionalHost } from "../riot/regions.js";
import type { RiotMatch, RiotParticipant } from "../riot/types.js";

// This is what the frontend receives. Keep this small and stable, the UI depends on it.

export interface RankedInfo {
  queue: "SOLO" | "FLEX";
  tier: string;
  rank: string;
  lp: number;
  wins: number;
  losses: number;
  winrate: number;
}

export interface MasteryInfo {
  championId: number;
  level: number;
  points: number;
}

export interface MatchSummary {
  matchId: string;
  queueId: number;
  gameMode: string;
  playedAt: number;
  durationSec: number;
  win: boolean;
  championName: string;
  champLevel: number;
  role: string;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  cs: number;
  csPerMin: number;
  visionScore: number;
  damage: number;
  gold: number;
  items: number[];
  placement: number | null;
  teams: TeamSummary[];
  participants: ParticipantSummary[];
}

export interface ParticipantSummary {
  name: string;
  tag: string;
  isSelf: boolean; 
  championName: string;
  champLevel: number;
  teamId: number; 
  placement: number | null;
  role: string; 
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  cs: number;
  visionScore: number;
  damage: number;
  damageShare: number; 
  gold: number;
  items: number[];
}

export interface TeamSummary {
  teamId: number; 
  placement: number | null;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  gold: number;
  damage: number;
}

export interface MatchPage {
  matches: MatchSummary[];
  nextStart: number | null;
}

export interface Profile extends MatchPage {
  region: Platform;
  gameName: string;
  tagLine: string;
  puuid: string;
  level: number;
  profileIconId: number;
  ranked: RankedInfo[];
  topMastery: MasteryInfo[];
}

const PROFILE_TTL_MS = 2 * 60_000;
const MATCH_TTL_MS = 24 * 60 * 60_000;

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

const ROLE_ORDER = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];
const roleRank = (role: string) => {
  const i = ROLE_ORDER.indexOf(role);
  return i === -1 ? ROLE_ORDER.length : i;
};


const groupId = (p: RiotParticipant) => p.playerSubteamId || p.subteamPlacement || p.teamId;
const placementOf = (p: RiotParticipant): number | null => p.subteamPlacement || null;

function summarizeParticipant(p: RiotParticipant, puuid: string, teamDamage: number): ParticipantSummary {
  return {
    name: p.riotIdGameName || "Unknown",
    tag: p.riotIdTagline ?? "",
    isSelf: p.puuid === puuid,
    championName: p.championName,
    champLevel: p.champLevel,
    teamId: groupId(p),
    placement: placementOf(p),
    role: p.teamPosition ?? "",
    win: p.win,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    kda: round2((p.kills + p.assists) / Math.max(1, p.deaths)),
    cs: p.totalMinionsKilled + p.neutralMinionsKilled,
    visionScore: p.visionScore,
    damage: p.totalDamageDealtToChampions,
    damageShare: teamDamage > 0 ? round1((p.totalDamageDealtToChampions / teamDamage) * 100) : 0,
    gold: p.goldEarned,
    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6],
  };
}

function summarizeTeams(participants: RiotParticipant[]): TeamSummary[] {
  const byTeam = new Map<number, TeamSummary>();
  for (const p of participants) {
    const t = byTeam.get(groupId(p)) ?? {
      teamId: groupId(p),
      placement: placementOf(p),
      win: p.win,
      kills: 0,
      deaths: 0,
      assists: 0,
      gold: 0,
      damage: 0,
    };
    t.kills += p.kills;
    t.deaths += p.deaths;
    t.assists += p.assists;
    t.gold += p.goldEarned;
    t.damage += p.totalDamageDealtToChampions;
    byTeam.set(groupId(p), t);
  }
  const teams = [...byTeam.values()];
  const ranked = teams.every((t) => t.placement !== null);
  return teams.sort((a, b) => (ranked ? a.placement! - b.placement! : 0) || a.teamId - b.teamId);
}

export function summarizeMatch(match: RiotMatch, puuid: string): MatchSummary | undefined {
  const p = match.info.participants.find((x) => x.puuid === puuid);
  if (!p) return undefined;

  const cs = p.totalMinionsKilled + p.neutralMinionsKilled;
  const minutes = match.info.gameDuration / 60;

  const teams = summarizeTeams(match.info.participants);
  const damageByTeam = new Map(teams.map((t) => [t.teamId, t.damage]));
  const teamOrder = new Map(teams.map((t, i) => [t.teamId, i]));
  const participants = match.info.participants
    .map((x) => summarizeParticipant(x, puuid, damageByTeam.get(groupId(x)) ?? 0))
    .sort(
      (a, b) =>
        (teamOrder.get(a.teamId) ?? 0) - (teamOrder.get(b.teamId) ?? 0) || roleRank(a.role) - roleRank(b.role),
    );

  return {
    matchId: match.metadata.matchId,
    queueId: match.info.queueId,
    gameMode: match.info.gameMode,
    playedAt: match.info.gameCreation,
    durationSec: match.info.gameDuration,
    win: p.win,
    championName: p.championName,
    champLevel: p.champLevel,
    role: p.teamPosition ?? "",
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    kda: round2((p.kills + p.assists) / Math.max(1, p.deaths)),
    cs,
    csPerMin: minutes > 0 ? round2(cs / minutes) : 0,
    visionScore: p.visionScore,
    damage: p.totalDamageDealtToChampions,
    gold: p.goldEarned,
    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6],
    placement: placementOf(p),
    teams,
    participants,
  };
}

const MATCH_ID_PATTERN = /^([A-Z0-9]+)_(\d+)$/;

function parseMatchId(id: string): { platform: string; num: bigint } | null {
  const match = MATCH_ID_PATTERN.exec(id);
  if (!match) return null;
  return { platform: match[1]!, num: BigInt(match[2]!) };
}

function mergeMatchIds(lists: string[][]): string[] {
  const entries: { id: string; parsed: { platform: string; num: bigint } | null; index: number }[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (let index = 0; index < list.length; index++) {
      const id = list[index]!;
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({ id, parsed: parseMatchId(id), index });
    }
  }
  const firstPlatform = entries[0]?.parsed?.platform;
  const samePlatform = Boolean(firstPlatform) && entries.every((e) => e.parsed?.platform === firstPlatform);
  entries.sort((a, b) => {
    if (samePlatform) {
      return b.parsed!.num > a.parsed!.num ? 1 : b.parsed!.num < a.parsed!.num ? -1 : 0;
    }
    return a.index - b.index;
  });
  return entries.map((e) => e.id).slice(0, 100);
}

export class ProfileService {
  constructor(
    private readonly riot: RiotClient,
    private readonly cache: Cache,
  ) {}

  private async fetchMatch(host: RegionalHost, matchId: string, signal?: AbortSignal): Promise<RiotMatch> {
    const key = `match:${host}:${matchId}`;
    const cached = await this.cache.get<RiotMatch>(key);
    if (cached) return cached;
    const activeSignal = signal ?? currentRequestSignal();
    if (activeSignal?.aborted) throw createAbortError(activeSignal);
    const match = signal
      ? await this.riot.getMatch(host, matchId, signal)
      : await this.riot.getMatch(host, matchId);
    if (activeSignal?.aborted) throw createAbortError(activeSignal);
    await this.cache.set(key, match, MATCH_TTL_MS);
    return match;
  }

  async getMatchPage(
    platform: Platform,
    puuid: string,
    start = 0,
    queue?: number | number[],
    signal?: AbortSignal,
  ): Promise<MatchPage> {
    if (!Number.isInteger(start) || start < 0 || start > 90 || start % 10 !== 0) {
      throw new RangeError("Invalid match offset");
    }
    let queues: number[] = [];
    if (queue !== undefined) {
      const raw = Array.isArray(queue) ? queue : [queue];
      if (raw.length === 0 || raw.length > 5 || raw.some((q) => !Number.isInteger(q) || q <= 0)) {
        throw new RangeError("Invalid match queue");
      }
      queues = [...new Set(raw)].sort((a, b) => a - b);
    }
    const queueKey = queues.length === 0 ? "" : `:q${queues.join(",")}`;
    const key = `matches:${platform}:${puuid}${queueKey}:${start}`;
    const cached = await this.cache.get<MatchPage>(key);
    if (cached) return cached;
    const activeSignal = signal ?? currentRequestSignal();
    if (activeSignal?.aborted) throw createAbortError(activeSignal);
    const host = regionalHostFor(platform);
    let ids: string[];
    let nextStart: number | null;
    if (queues.length === 0) {
      ids = signal
        ? await this.riot.getMatchIds(host, puuid, 10, start, undefined, signal)
        : await this.riot.getMatchIds(host, puuid, 10, start);
      nextStart = ids.length < 10 || start + 10 >= 100 ? null : start + 10;
    } else if (queues.length === 1) {
      ids = signal
        ? await this.riot.getMatchIds(host, puuid, 10, start, queues[0]!, signal)
        : await this.riot.getMatchIds(host, puuid, 10, start, queues[0]!);
      nextStart = ids.length < 10 || start + 10 >= 100 ? null : start + 10;
    } else {
      const idsKey = `matchIds:${platform}:${puuid}:q${queues.join(",")}`;
      let allIds = await this.cache.get<string[]>(idsKey);
      if (!allIds) {
        const lists = await Promise.all(
          queues.map((q) =>
            signal
              ? this.riot.getMatchIds(host, puuid, 100, 0, q, signal)
              : this.riot.getMatchIds(host, puuid, 100, 0, q),
          ),
        );
        if (activeSignal?.aborted) throw createAbortError(activeSignal);
        allIds = mergeMatchIds(lists);
        await this.cache.set(idsKey, allIds, PROFILE_TTL_MS);
      }
      ids = allIds.slice(start, start + 10);
      nextStart = start + 10 < allIds.length && start + 10 < 100 ? start + 10 : null;
    }
    const matches = await Promise.all(ids.map((id) => this.fetchMatch(host, id, signal)));
    if (activeSignal?.aborted) throw createAbortError(activeSignal);
    const page: MatchPage = {
      matches: matches.map((match) => summarizeMatch(match, puuid))
        .filter((match): match is MatchSummary => match !== undefined)
        .sort((a, b) => b.playedAt - a.playedAt),
      nextStart,
    };
    await this.cache.set(key, page, PROFILE_TTL_MS);
    return page;
  }

  async getProfile(platform: Platform, gameName: string, tagLine: string, signal?: AbortSignal): Promise<Profile> {
    const key = `profile:${platform}:${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
    const cached = await this.cache.get<Profile>(key);
    if (cached) return cached;

    const activeSignal = signal ?? currentRequestSignal();
    if (activeSignal?.aborted) throw createAbortError(activeSignal);

    const account = signal
      ? await this.riot.getAccountByRiotId(platform, gameName, tagLine, signal)
      : await this.riot.getAccountByRiotId(platform, gameName, tagLine);

    const [summoner, entries, mastery, page] = await Promise.all([
      signal
        ? this.riot.getSummonerByPuuid(platform, account.puuid, signal)
        : this.riot.getSummonerByPuuid(platform, account.puuid),
      signal
        ? this.riot.getRankedEntries(platform, account.puuid, signal)
        : this.riot.getRankedEntries(platform, account.puuid),
      signal
        ? this.riot.getTopMastery(platform, account.puuid, 3, signal)
        : this.riot.getTopMastery(platform, account.puuid, 3),
      this.getMatchPage(platform, account.puuid, 0, undefined, signal),
    ]);
    if (activeSignal?.aborted) throw createAbortError(activeSignal);

    const ranked: RankedInfo[] = entries.flatMap((e) => {
      const queue = e.queueType === "RANKED_SOLO_5x5" ? "SOLO" : e.queueType === "RANKED_FLEX_SR" ? "FLEX" : undefined;
      if (!queue) return [];
      const games = e.wins + e.losses;
      return [{
        queue,
        tier: e.tier,
        rank: e.rank,
        lp: e.leaguePoints,
        wins: e.wins,
        losses: e.losses,
        winrate: games > 0 ? Math.round((e.wins / games) * 100) : 0,
      }];
    });

    const profile: Profile = {
      region: platform,
      gameName: account.gameName,
      tagLine: account.tagLine,
      puuid: account.puuid,
      level: summoner.summonerLevel,
      profileIconId: summoner.profileIconId,
      ranked,
      topMastery: mastery.map((m) => ({
        championId: m.championId,
        level: m.championLevel,
        points: m.championPoints,
      })),
      ...page,
    };

    await this.cache.set(key, profile, PROFILE_TTL_MS);
    return profile;
  }
}
