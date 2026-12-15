import { describe, expect, it, vi } from "vitest";
import { MemoryCache } from "../src/cache.js";
import type { RiotClient } from "../src/riot/client.js";
import { isAbortError } from "../src/riot/rateLimiter.js";
import { ProfileService, summarizeMatch } from "../src/services/profile.js";
import { fakeClock, makeMatch, makeMatchWith, makeParticipant } from "./helpers.js";

describe("summarizeMatch", () => {
  it("computes KDA, CS and CS/min for the requested player", () => {
    const match = makeMatch("EUW1_1", 1000, { kills: 10, deaths: 2, assists: 5 }, 1800);

    const s = summarizeMatch(match, "me");

    expect(s).toMatchObject({
      matchId: "EUW1_1",
      win: true,
      championName: "Ahri",
      role: "MIDDLE",
      kills: 10,
      deaths: 2,
      assists: 5,
      kda: 7.5, // (10 + 5) / 2
      cs: 200, // 180 lane + 20 jungle
      csPerMin: 6.67, // 200 / 30 min
      visionScore: 25,
    });
    expect(s?.items).toEqual([1, 2, 3, 0, 0, 0, 3340]);
  });

  it("treats zero deaths as one death so KDA never divides by zero", () => {
    const match = makeMatch("EUW1_2", 1000, { kills: 10, deaths: 0, assists: 5 });
    expect(summarizeMatch(match, "me")?.kda).toBe(15);
  });

  it("returns undefined if the player is not in the match", () => {
    expect(summarizeMatch(makeMatch("EUW1_3", 1000), "stranger")).toBeUndefined();
  });

  it("reports a loss for the right player", () => {
    const match = makeMatch("EUW1_4", 1000, { win: false });
    expect(summarizeMatch(match, "me")?.win).toBe(false);
    expect(summarizeMatch(match, "other")?.win).toBe(false);
  });
});

describe("summarizeMatch: participants and teams", () => {
  // Deliberately shuffled input: Riot doesn't guarantee display order.
  const match = makeMatchWith("EUW1_9", [
    makeParticipant({ puuid: "b-adc", riotIdGameName: "BlueAdc", teamId: 100, teamPosition: "BOTTOM", kills: 5, deaths: 1, assists: 3, totalDamageDealtToChampions: 10000, goldEarned: 11000, win: true }),
    makeParticipant({ puuid: "r-top", riotIdGameName: "RedTop", teamId: 200, teamPosition: "TOP", kills: 2, deaths: 6, assists: 1, totalDamageDealtToChampions: 8000, goldEarned: 9000, win: false }),
    makeParticipant({ puuid: "me", riotIdGameName: "Tester", teamId: 100, teamPosition: "MIDDLE", kills: 10, deaths: 2, assists: 5, totalDamageDealtToChampions: 30000, goldEarned: 14000, win: true }),
    makeParticipant({ puuid: "b-top", riotIdGameName: "BlueTop", teamId: 100, teamPosition: "TOP", kills: 1, deaths: 3, assists: 9, totalDamageDealtToChampions: 10000, goldEarned: 10000, win: true }),
    makeParticipant({ puuid: "r-sup", riotIdGameName: "RedSup", teamId: 200, teamPosition: "UTILITY", kills: 0, deaths: 7, assists: 4, totalDamageDealtToChampions: 2000, goldEarned: 6000, win: false }),
  ]);
  const summary = summarizeMatch(match, "me")!;

  it("orders players by team, then by role", () => {
    expect(summary.participants.map((p) => p.name)).toEqual(["BlueTop", "Tester", "BlueAdc", "RedTop", "RedSup"]);
  });

  it("marks only the requested player as isSelf", () => {
    expect(summary.participants.filter((p) => p.isSelf).map((p) => p.name)).toEqual(["Tester"]);
  });

  it("never exposes Riot puuids to the client", () => {
    for (const p of summary.participants) expect("puuid" in p).toBe(false);
    expect(JSON.stringify(summary.participants)).not.toContain("b-adc");
  });

  it("computes each player's share of their own team's damage", () => {
    const share = Object.fromEntries(summary.participants.map((p) => [p.name, p.damageShare]));
    // Blue team total = 10000 + 30000 + 10000 = 50000; red = 10000
    expect(share).toEqual({ BlueTop: 20, Tester: 60, BlueAdc: 20, RedTop: 80, RedSup: 20 });
  });

  it("sums team totals and keeps the win flag", () => {
    expect(summary.teams).toEqual([
      { teamId: 100, placement: null, win: true, kills: 16, deaths: 6, assists: 17, gold: 35000, damage: 50000 },
      { teamId: 200, placement: null, win: false, kills: 2, deaths: 13, assists: 5, gold: 15000, damage: 10000 },
    ]);
  });

  it("has no placement outside Arena", () => {
    expect(summary.placement).toBeNull();
    expect(summary.participants.every((p) => p.placement === null)).toBe(true);
  });

  it("falls back to 'Unknown' when Riot sends no name, and 0% share for a zero-damage team", () => {
    const m = makeMatchWith("EUW1_10", [
      makeParticipant({ puuid: "me", riotIdGameName: "", totalDamageDealtToChampions: 0 }),
      makeParticipant({ puuid: "x", teamId: 200, totalDamageDealtToChampions: 5000 }),
    ]);
    const s = summarizeMatch(m, "me")!;
    expect(s.participants[0]?.name).toBe("Unknown");
    expect(s.participants[0]?.damageShare).toBe(0);
  });

  it("handles modes with many teams and no roles (Arena-style)", () => {
    const m = makeMatchWith(
      "EUW1_11",
      [100, 200, 300, 400].flatMap((teamId) => [
        makeParticipant({ puuid: teamId === 300 ? "me" : `p${teamId}a`, teamId, teamPosition: "" }),
        makeParticipant({ puuid: `p${teamId}b`, teamId, teamPosition: "" }),
      ]),
    );
    const s = summarizeMatch(m, "me")!;
    expect(s.teams.map((t) => t.teamId)).toEqual([100, 200, 300, 400]);
    expect(s.participants).toHaveLength(8);
  });
});

describe("summarizeMatch: Arena duos", () => {
  // Riot gives Arena players teamId 100/200 (the two halves) plus a duo id and the duo's place.
  const duo = (subteam: number, place: number, names: [string, string], win: boolean, dmg: [number, number]) =>
    names.map((name, i) =>
      makeParticipant({
        puuid: name === "Me" ? "me" : name,
        riotIdGameName: name,
        teamId: subteam <= 4 ? 100 : 200,
        teamPosition: "",
        playerSubteamId: subteam,
        subteamPlacement: place,
        win,
        kills: 3,
        deaths: 1,
        assists: 2,
        totalDamageDealtToChampions: dmg[i]!,
        goldEarned: 5000,
      }),
    );

  // Shuffled on purpose: subteam ids 1..4 finished 3rd, 1st, 4th, 2nd.
  const match = makeMatchWith("EUW1_A", [
    ...duo(1, 3, ["A1", "A2"], false, [1000, 1000]),
    ...duo(2, 1, ["Me", "B2"], true, [6000, 2000]),
    ...duo(3, 4, ["C1", "C2"], false, [500, 500]),
    ...duo(4, 2, ["D1", "D2"], true, [3000, 1000]),
  ]);
  const summary = summarizeMatch(match, "me")!;

  it("groups players by duo and orders the duos by placement, best first", () => {
    expect(summary.teams.map((t) => [t.teamId, t.placement])).toEqual([
      [2, 1],
      [4, 2],
      [1, 3],
      [3, 4],
    ]);
    expect(summary.participants.map((p) => p.name)).toEqual(["Me", "B2", "D1", "D2", "A1", "A2", "C1", "C2"]);
  });

  it("reports the profile owner's own placement", () => {
    expect(summary.placement).toBe(1);
  });

  it("carries the duo's win flag and per-duo totals", () => {
    expect(summary.teams[0]).toEqual({
      teamId: 2, placement: 1, win: true, kills: 6, deaths: 2, assists: 4, gold: 10000, damage: 8000,
    });
    expect(summary.teams[3]?.win).toBe(false);
  });

  it("computes damage share within the duo", () => {
    const me = summary.participants.find((p) => p.isSelf)!;
    expect(me.damageShare).toBe(75); // 6000 of the duo's 8000
    expect(summary.participants.find((p) => p.name === "B2")?.damageShare).toBe(25);
  });

  it("puts every participant in exactly one duo group", () => {
    const groupIds = new Set(summary.teams.map((t) => t.teamId));
    expect(summary.participants.every((p) => groupIds.has(p.teamId))).toBe(true);
  });
});

describe("summarizeMatch: Riot sends 0 for the Arena-only fields in normal modes", () => {
  // Regression: 0 is a real number, so `playerSubteamId ?? teamId` put all 10 players in one group.
  const quirky = (puuid: string, name: string, teamId: number, role: string, win: boolean) =>
    makeParticipant({ puuid, riotIdGameName: name, teamId, teamPosition: role, win, playerSubteamId: 0, subteamPlacement: 0 });

  const match = makeMatchWith("EUW1_Q", [
    quirky("me", "Tester", 100, "BOTTOM", true),
    quirky("a", "BlueTop", 100, "TOP", true),
    quirky("b", "RedTop", 200, "TOP", false),
    quirky("c", "RedSup", 200, "UTILITY", false),
  ]);
  const summary = summarizeMatch(match, "me")!;

  it("still splits players into the two real teams", () => {
    expect(summary.teams.map((t) => t.teamId)).toEqual([100, 200]);
    expect(summary.participants.map((p) => [p.name, p.teamId])).toEqual([
      ["BlueTop", 100],
      ["Tester", 100],
      ["RedTop", 200],
      ["RedSup", 200],
    ]);
  });

  it("treats a 0 placement as 'no placement'", () => {
    expect(summary.placement).toBeNull();
    expect(summary.teams.every((t) => t.placement === null)).toBe(true);
    expect(summary.participants.every((p) => p.placement === null)).toBe(true);
  });
});

describe("summarizeMatch: Arena with trios (6 teams of 3)", () => {
  // Arena is currently 18 players: six subteams of three, split across Riot teams 100 and 200.
  const places = [4, 1, 6, 2, 5, 3]; // finishing place of subteams 1..6
  const players = [1, 2, 3, 4, 5, 6].flatMap((subteam) =>
    [0, 1, 2].map((slot) =>
      makeParticipant({
        puuid: subteam === 5 && slot === 0 ? "me" : `s${subteam}p${slot}`,
        riotIdGameName: `S${subteam}P${slot}`,
        teamId: subteam <= 3 ? 100 : 200,
        teamPosition: "",
        playerSubteamId: subteam,
        subteamPlacement: places[subteam - 1]!,
        win: places[subteam - 1]! <= 3,
      }),
    ),
  );
  const summary = summarizeMatch(makeMatchWith("EUW1_T", players), "me")!;

  it("makes six groups of three, ordered by placement", () => {
    expect(summary.teams.map((t) => [t.teamId, t.placement])).toEqual([
      [2, 1], [4, 2], [6, 3], [1, 4], [5, 5], [3, 6],
    ]);
    for (const t of summary.teams) {
      expect(summary.participants.filter((p) => p.teamId === t.teamId)).toHaveLength(3);
    }
  });

  it("reports the profile owner's placement", () => {
    expect(summary.placement).toBe(5);
  });

  it("still splits 6 teams of 3 by subteamPlacement when playerSubteamId is omitted or 0", () => {
    const fallbackPlayers = [1, 2, 3, 4, 5, 6].flatMap((place) =>
      [0, 1, 2].map((slot) =>
        makeParticipant({
          puuid: place === 2 && slot === 0 ? "me" : `t${place}p${slot}`,
          riotIdGameName: `T${place}P${slot}`,
          teamId: place <= 3 ? 100 : 200,
          teamPosition: "",
          playerSubteamId: 0,
          subteamPlacement: place,
          win: place <= 3,
        }),
      ),
    );
    const s = summarizeMatch(makeMatchWith("EUW1_T_FALLBACK", fallbackPlayers), "me")!;
    expect(s.teams.map((t) => [t.teamId, t.placement])).toEqual([
      [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6],
    ]);
    for (const t of s.teams) {
      expect(s.participants.filter((p) => p.teamId === t.teamId)).toHaveLength(3);
    }
  });
});

function fakeRiot() {
  const matches = {
    A: makeMatch("A", 1_000),
    B: makeMatch("B", 3_000),
    C: makeMatch("C", 2_000),
  };
  return {
    getAccountByRiotId: vi.fn().mockResolvedValue({ puuid: "me", gameName: "Tester", tagLine: "EUW" }),
    getSummonerByPuuid: vi.fn().mockResolvedValue({ profileIconId: 5, summonerLevel: 321 }),
    getRankedEntries: vi.fn().mockResolvedValue([
      { queueType: "RANKED_SOLO_5x5", tier: "GOLD", rank: "II", leaguePoints: 45, wins: 60, losses: 40 },
      { queueType: "RANKED_TFT_DOUBLE_UP", tier: "SILVER", rank: "I", leaguePoints: 10, wins: 1, losses: 1 },
    ]),
    getTopMastery: vi.fn().mockResolvedValue([
      { championId: 103, championLevel: 7, championPoints: 250000 },
      { championId: 1, championLevel: 6, championPoints: 100000 },
    ]),
    getMatchIds: vi.fn().mockResolvedValue(["A", "B", "C"]),
    getMatch: vi.fn().mockImplementation(async (_host: string, id: keyof typeof matches) => matches[id]),
  };
}

describe("ProfileService", () => {
  it("assembles a profile from the Riot responses", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());

    const profile = await service.getProfile("euw1", "Tester", "EUW");

    expect(profile).toMatchObject({
      region: "euw1",
      gameName: "Tester",
      tagLine: "EUW",
      level: 321,
      profileIconId: 5,
    });
    expect(profile.topMastery).toEqual([
      { championId: 103, level: 7, points: 250000 },
      { championId: 1, level: 6, points: 100000 },
    ]);
  });

  it("keeps only solo/flex ranked queues and computes winrate", async () => {
    const service = new ProfileService(fakeRiot() as unknown as RiotClient, new MemoryCache());

    const profile = await service.getProfile("euw1", "Tester", "EUW");

    expect(profile.ranked).toEqual([
      { queue: "SOLO", tier: "GOLD", rank: "II", lp: 45, wins: 60, losses: 40, winrate: 60 },
    ]);
  });

  it("sorts matches newest first", async () => {
    const service = new ProfileService(fakeRiot() as unknown as RiotClient, new MemoryCache());

    const profile = await service.getProfile("euw1", "Tester", "EUW");

    expect(profile.matches.map((m) => m.matchId)).toEqual(["B", "C", "A"]);
  });

  it("asks Riot for matches on the regional host", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());

    await service.getProfile("euw1", "Tester", "EUW");

    expect(riot.getMatchIds).toHaveBeenCalledWith("europe", "me", 10, 0);
  });

  it("serves repeat lookups from the cache (case-insensitive) without calling Riot again", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());

    await service.getProfile("euw1", "Tester", "EUW");
    await service.getProfile("euw1", "tester", "euw");

    expect(riot.getAccountByRiotId).toHaveBeenCalledTimes(1);
    expect(riot.getMatch).toHaveBeenCalledTimes(3);
  });
});

describe("ProfileService match pagination", () => {
  it("fetches only the requested page, caches it, and does not fetch account details", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    const page = await service.getMatchPage("eun1", "me", 10);
    await service.getMatchPage("eun1", "me", 10);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(1);
    expect(riot.getMatchIds).toHaveBeenCalledWith("europe", "me", 10, 10);
    expect(riot.getMatch).toHaveBeenCalledTimes(3);
    expect(riot.getAccountByRiotId).not.toHaveBeenCalled();
    expect(page.nextStart).toBeNull();
    expect(page.matches.map((m) => m.matchId)).toEqual(["B", "C", "A"]);
  });
  it("advances by IDs, stops at 100, and handles an empty history", async () => {
    const riot = fakeRiot();
    riot.getMatchIds.mockResolvedValue(Array(10).fill("A"));
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    expect((await service.getMatchPage("euw1", "me", 80)).nextStart).toBe(90);
    expect((await service.getMatchPage("euw1", "me", 90)).nextStart).toBeNull();
    // Cursor must advance even if a returned match lacks the requested participant.
    expect((await service.getMatchPage("euw1", "other-player", 10))).toMatchObject({ matches: [], nextStart: 20 });
    riot.getMatchIds.mockResolvedValue([]);
    expect(await service.getMatchPage("euw1", "me", 20)).toEqual({ matches: [], nextStart: null });
  });
  it("does not cache a failed page and permits retry", async () => {
    const riot = fakeRiot();
    riot.getMatch.mockRejectedValueOnce(new Error("network"));
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    await expect(service.getMatchPage("euw1", "me", 10)).rejects.toThrow("network");
    expect((await service.getMatchPage("euw1", "me", 10)).matches).toHaveLength(3);
  });
  it("rejects offsets outside the ten-page history", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    for (const start of [-10, 100, 1, 1.5, NaN]) await expect(service.getMatchPage("euw1", "me", start)).rejects.toThrow("Invalid match offset");
    expect(riot.getMatchIds).not.toHaveBeenCalled();
  });
  it("forwards queue filter, caches separately per queue, and reuses cached raw matches", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    const unfiltered = await service.getMatchPage("euw1", "me", 0);
    const soloOnly = await service.getMatchPage("euw1", "me", 0, 420);
    await service.getMatchPage("euw1", "me", 0, 420);
    expect(unfiltered.matches).toHaveLength(3);
    expect(soloOnly.matches).toHaveLength(3);
    expect(riot.getMatchIds).toHaveBeenNthCalledWith(1, "europe", "me", 10, 0);
    expect(riot.getMatchIds).toHaveBeenNthCalledWith(2, "europe", "me", 10, 0, 420);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(2);
    expect(riot.getMatch).toHaveBeenCalledTimes(3);
  });
  it("rejects invalid queue filters without calling Riot", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    for (const queue of [0, -1, 1.5, NaN, [], [450, 0], [1, 2, 3, 4, 5, 6]]) {
      await expect(service.getMatchPage("euw1", "me", 0, queue)).rejects.toThrow("Invalid match queue");
    }
    expect(riot.getMatchIds).not.toHaveBeenCalled();
  });
  it("merges multi-queue match IDs chronologically and paginates ten matches at a time", async () => {
    const riot = fakeRiot();
    const aramIds = ["EUW1_19", "EUW1_17", "EUW1_15", "EUW1_13", "EUW1_11", "EUW1_9"];
    const mayhemIds = ["EUW1_20", "EUW1_18", "EUW1_16", "EUW1_14", "EUW1_12", "EUW1_10"];
    riot.getMatchIds.mockImplementation(async (_host: string, _puuid: string, _count: number, _start: number, queue?: number) => {
      if (queue === 450) return aramIds;
      if (queue === 2400) return mayhemIds;
      return [];
    });
    riot.getMatch.mockImplementation(async (_host: string, id: string) => {
      const n = Number(id.split("_")[1]);
      return makeMatch(id, n * 1000, {}, 1200);
    });
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());

    const page1 = await service.getMatchPage("euw1", "me", 0, [450, 2400]);
    expect(riot.getMatchIds).toHaveBeenNthCalledWith(1, "europe", "me", 100, 0, 450);
    expect(riot.getMatchIds).toHaveBeenNthCalledWith(2, "europe", "me", 100, 0, 2400);
    expect(page1.matches.map((m) => m.matchId)).toEqual([
      "EUW1_20", "EUW1_19", "EUW1_18", "EUW1_17", "EUW1_16",
      "EUW1_15", "EUW1_14", "EUW1_13", "EUW1_12", "EUW1_11",
    ]);
    expect(page1.nextStart).toBe(10);

    const page2 = await service.getMatchPage("euw1", "me", 10, [450, 2400]);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(2);
    expect(page2.matches.map((m) => m.matchId)).toEqual(["EUW1_10", "EUW1_9"]);
    expect(page2.nextStart).toBeNull();
  });
  it("merges Arena 2x8 (1700, 1710) and Arena 3x6 (1750) queues while preserving per-team player counts", async () => {
    const riot = fakeRiot();
    const makeArenaMatch = (id: string, num: number, queueId: number, perTeam: 2 | 3) => {
      const teamsCount = perTeam === 2 ? 8 : 6;
      const participants = Array.from({ length: teamsCount }, (_, teamIdx) =>
        Array.from({ length: perTeam }, (_, slot) =>
          makeParticipant({
            puuid: teamIdx === 0 && slot === 0 ? "me" : `${id}_${teamIdx}_${slot}`,
            riotIdGameName: `P${teamIdx}_${slot}`,
            teamId: teamIdx < teamsCount / 2 ? 100 : 200,
            teamPosition: "",
            playerSubteamId: teamIdx + 1,
            subteamPlacement: teamIdx + 1,
            win: teamIdx < teamsCount / 2,
          }),
        ),
      ).flat();
      const raw = makeMatchWith(id, participants, 900);
      raw.info.queueId = queueId;
      raw.info.gameMode = "CHERRY";
      raw.info.gameCreation = num * 1000;
      return raw;
    };

    riot.getMatchIds.mockImplementation(async (_host: string, _puuid: string, _count: number, _start: number, queue?: number) => {
      if (queue === 1700) return ["EUW1_10"];
      if (queue === 1710) return [];
      if (queue === 1750) return ["EUW1_11"];
      return [];
    });
    riot.getMatch.mockImplementation(async (_host: string, id: string) =>
      id === "EUW1_11" ? makeArenaMatch(id, 11, 1750, 3) : makeArenaMatch(id, 10, 1700, 2),
    );

    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    const page = await service.getMatchPage("euw1", "me", 0, [1700, 1710, 1750]);

    expect(riot.getMatchIds).toHaveBeenCalledWith("europe", "me", 100, 0, 1700);
    expect(riot.getMatchIds).toHaveBeenCalledWith("europe", "me", 100, 0, 1710);
    expect(riot.getMatchIds).toHaveBeenCalledWith("europe", "me", 100, 0, 1750);
    expect(page.matches.map((m) => [m.matchId, m.queueId, m.teams.length])).toEqual([
      ["EUW1_11", 1750, 6],
      ["EUW1_10", 1700, 8],
    ]);
    const triosMatch = page.matches[0]!;
    const duosMatch = page.matches[1]!;
    expect(triosMatch.teams.every((t) => triosMatch.participants.filter((p) => p.teamId === t.teamId).length === 3)).toBe(true);
    expect(duosMatch.teams.every((t) => duosMatch.participants.filter((p) => p.teamId === t.teamId).length === 2)).toBe(true);
    expect(page.nextStart).toBeNull();
  });
  it("keeps completed matches cached for 24 hours even after match pages expire", async () => {
    const clock = fakeClock();
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache(clock.now));

    await service.getMatchPage("euw1", "me", 0);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(1);
    expect(riot.getMatch).toHaveBeenCalledTimes(3);

    clock.advance(60 * 60_000); // 1 hour > 2m page TTL, < 24h match TTL
    await service.getMatchPage("euw1", "me", 0);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(2);
    expect(riot.getMatch).toHaveBeenCalledTimes(3);

    clock.advance(23 * 60 * 60_000); // 24 hours elapsed
    await service.getMatchPage("euw1", "me", 0);
    expect(riot.getMatchIds).toHaveBeenCalledTimes(3);
    expect(riot.getMatch).toHaveBeenCalledTimes(6);
  });
  it("aborts immediately when given an already-aborted signal", async () => {
    const riot = fakeRiot();
    const service = new ProfileService(riot as unknown as RiotClient, new MemoryCache());
    const controller = new AbortController();
    controller.abort();

    const err = await service.getMatchPage("euw1", "me", 0, undefined, controller.signal).catch((e: unknown) => e);
    expect(isAbortError(err)).toBe(true);
    expect(riot.getMatchIds).not.toHaveBeenCalled();
  });
});
