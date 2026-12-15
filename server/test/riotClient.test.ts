import { describe, expect, it, vi } from "vitest";
import { RiotApiError, RiotClient } from "../src/riot/client.js";
import { isAbortError, RateLimiter } from "../src/riot/rateLimiter.js";
import { fakeClock, jsonResponse, makeMatch, makeParticipant } from "./helpers.js";

function setup(responses: Response[], maxRetries?: number) {
  const clock = fakeClock();
  const limiter = new RateLimiter({ limits: [{ max: 1000, windowMs: 1000 }], ...clock });
  const fetchImpl = vi.fn();
  for (const r of responses) fetchImpl.mockResolvedValueOnce(r);
  const client = new RiotClient({
    apiKey: "RGAPI-test",
    limiter,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    ...(maxRetries !== undefined ? { maxRetries } : {}),
  });
  return { client, fetchImpl, clock };
}

describe("RiotClient", () => {
  it("looks up accounts on the regional host with the API key header", async () => {
    const { client, fetchImpl } = setup([jsonResponse({ puuid: "p1", gameName: "Faker", tagLine: "KR1" })]);

    const account = await client.getAccountByRiotId("euw1", "Faker", "KR1");

    expect(account).toEqual({ puuid: "p1", gameName: "Faker", tagLine: "KR1" });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Faker/KR1");
    expect((init.headers as Record<string, string>)["X-Riot-Token"]).toBe("RGAPI-test");
  });

  it("URL-encodes names with spaces and special characters", async () => {
    const { client, fetchImpl } = setup([jsonResponse({ puuid: "p1", gameName: "Hide on bush", tagLine: "KR1" })]);

    await client.getAccountByRiotId("kr", "Hide on bush", "KR1");

    const [url] = fetchImpl.mock.calls[0] as [string];
    expect(url).toContain("/Hide%20on%20bush/KR1");
  });

  it("uses the platform host for summoner data", async () => {
    const { client, fetchImpl } = setup([jsonResponse({ profileIconId: 12, summonerLevel: 345 })]);

    const summoner = await client.getSummonerByPuuid("na1", "p1");

    expect(summoner.summonerLevel).toBe(345);
    const [url] = fetchImpl.mock.calls[0] as [string];
    expect(url).toBe("https://na1.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/p1");
  });

  it("requests the top N masteries", async () => {
    const { client, fetchImpl } = setup([
      jsonResponse([{ championId: 103, championLevel: 7, championPoints: 250000 }]),
    ]);

    const mastery = await client.getTopMastery("euw1", "p1", 3);

    expect(mastery).toHaveLength(1);
    const [url] = fetchImpl.mock.calls[0] as [string];
    expect(url).toContain("/champion-masteries/by-puuid/p1/top?count=3");
  });

  it("throws RiotApiError with the status for non-OK responses", async () => {
    const { client } = setup([jsonResponse({ status: { message: "Data not found" } }, 404)]);

    const err = await client.getAccountByRiotId("euw1", "Nobody", "000").catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RiotApiError);
    expect((err as RiotApiError).status).toBe(404);
  });

  it("retries once after a 429, waiting for Retry-After", async () => {
    const { client, fetchImpl, clock } = setup([
      jsonResponse({}, 429, { "Retry-After": "2" }),
      jsonResponse({ profileIconId: 1, summonerLevel: 30 }),
    ]);

    const summoner = await client.getSummonerByPuuid("euw1", "p1");

    expect(summoner.summonerLevel).toBe(30);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(clock.now()).toBeGreaterThanOrEqual(2000);
  });

  it("gives up with a 429 error once retries are exhausted", async () => {
    const { client, fetchImpl } = setup(
      [jsonResponse({}, 429, { "Retry-After": "1" }), jsonResponse({}, 429, { "Retry-After": "1" })],
      1,
    );

    const err = await client.getSummonerByPuuid("euw1", "p1").catch((e: unknown) => e);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect((err as RiotApiError).status).toBe(429);
  });

  it("rejects responses that don't match the expected shape", async () => {
    const { client } = setup([jsonResponse({ unexpected: true })]);

    const err = await client.getSummonerByPuuid("euw1", "p1").catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RiotApiError);
    expect((err as RiotApiError).status).toBe(502);
  });
});

it("requests ten match IDs at the specified offset", async () => {
  const { client, fetchImpl } = setup([jsonResponse(["EUW1_1"])]);
  await client.getMatchIds("europe", "player", 10, 90);
  expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://europe.api.riotgames.com/lol/match/v5/matches/by-puuid/player/ids?start=90&count=10");
});

it("appends the queue filter only when requested", async () => {
  const { client, fetchImpl } = setup([jsonResponse(["EUW1_1"])]);
  await client.getMatchIds("europe", "player", 10, 0, 420);
  expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://europe.api.riotgames.com/lol/match/v5/matches/by-puuid/player/ids?start=0&count=10&queue=420");
});

it("parses extended participant stats, summoner spells, perks, challenges, and team objectives", async () => {
  const fullParticipant = makeParticipant({
    physicalDamageDealtToChampions: 14000,
    magicDamageDealtToChampions: 8000,
    trueDamageDealtToChampions: 2000,
    totalDamageTaken: 19500,
    damageSelfMitigated: 12000,
    totalTimeSpentDead: 95,
    firstBloodKill: true,
    firstBloodAssist: false,
    doubleKills: 2,
    tripleKills: 1,
    quadraKills: 0,
    pentaKills: 0,
    totalHealsOnTeammates: 1500,
    totalDamageShieldedOnTeammates: 2200,
    timeCCingOthers: 34,
    damageDealtToObjectives: 9800,
    damageDealtToTurrets: 4200,
    turretTakedowns: 3,
    inhibitorTakedowns: 1,
    dragonKills: 1,
    baronKills: 0,
    wardsPlaced: 12,
    wardsKilled: 4,
    detectorWardsPlaced: 3,
    goldSpent: 12400,
    champExperience: 17500,
    gameEndedInEarlySurrender: false,
    gameEndedInSurrender: true,
    summoner1Id: 4,
    summoner2Id: 14,
    perks: {
      statPerks: { defense: 5001, flex: 5008, offense: 5008 },
      styles: [
        {
          description: "primaryStyle",
          style: 8100,
          selections: [{ perk: 8112, var1: 650, var2: 0, var3: 0 }],
        },
        {
          description: "subStyle",
          style: 8200,
          selections: [{ perk: 8226, var1: 250, var2: 12, var3: 0 }],
        },
      ],
    },
    challenges: {
      soloKills: 2,
      turretPlatesTaken: 3,
      laningPhaseGoldExpAdvantage: 1.15,
      maxCsAdvantageOnLaneOpponent: 18,
      effectiveHealAndShielding: 3400,
      damageTakenOnTeamPercentage: 0.24,
      killParticipation: 0.62,
      teamDamagePercentage: 0.31,
    },
  });
  const payload = makeMatch("EUW1_FULL", 1_700_000_000_000);
  payload.info.participants = [fullParticipant];
  payload.info.teams = [
    {
      teamId: 100,
      win: true,
      objectives: {
        baron: { first: true, kills: 1 },
        champion: { first: true, kills: 24 },
        dragon: { first: true, kills: 3 },
        horde: { first: false, kills: 3 },
        inhibitor: { first: true, kills: 1 },
        riftHerald: { first: true, kills: 1 },
        tower: { first: true, kills: 7 },
      },
    },
  ];
  const { client } = setup([jsonResponse(payload)]);

  const parsed = await client.getMatch("europe", "EUW1_FULL");
  const participant = parsed.info.participants[0];

  expect(participant?.summoner1Id).toBe(4);
  expect(participant?.summoner2Id).toBe(14);
  expect(participant?.gameEndedInSurrender).toBe(true);
  expect(participant?.perks?.styles[0]?.selections[0]?.perk).toBe(8112);
  expect(participant?.challenges?.soloKills).toBe(2);
  expect(parsed.info.teams?.[0]?.objectives?.horde).toEqual({ first: false, kills: 3 });
});

it("still parses minimal Match-v5 payloads lacking optional extended fields", async () => {
  const minimal = makeMatch("EUW1_MIN", 1_700_000_000_000);
  const { client } = setup([jsonResponse(minimal)]);

  const parsed = await client.getMatch("europe", "EUW1_MIN");

  expect(parsed.metadata.matchId).toBe("EUW1_MIN");
  expect(parsed.info.teams).toBeUndefined();
  expect(parsed.info.participants[0]?.perks).toBeUndefined();
});

it("rejects malformed extended match fields with status 502", async () => {
  const bad = makeMatch("EUW1_BAD", 1_700_000_000_000);
  bad.info.participants[0] = {
    ...bad.info.participants[0]!,
    summoner1Id: "Flash" as unknown as number,
    perks: { styles: "invalid" as unknown as [] },
  };
  const { client } = setup([jsonResponse(bad)]);

  const err = await client.getMatch("europe", "EUW1_BAD").catch((e: unknown) => e);

  expect(err).toBeInstanceOf(RiotApiError);
  expect((err as RiotApiError).status).toBe(502);
});

it("aborts waiting RiotClient requests without calling fetch", async () => {
  const clock = fakeClock();
  const limiter = new RateLimiter({ limits: [{ max: 1, windowMs: 10_000 }], ...clock });
  await limiter.acquire();

  const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(makeMatch("EUW1_1", 1000)));
  const client = new RiotClient({
    apiKey: "RGAPI-test",
    limiter,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

  const controller = new AbortController();
  const pending = client.getMatch("europe", "EUW1_1", controller.signal);
  controller.abort();

  const err = await pending.catch((e: unknown) => e);
  expect(isAbortError(err)).toBe(true);
  expect(fetchImpl).not.toHaveBeenCalled();
});

it("forwards explicit AbortSignal to fetch options", async () => {
  const { client, fetchImpl } = setup([jsonResponse(makeMatch("EUW1_SIG", 1000))]);
  const controller = new AbortController();

  await client.getMatch("europe", "EUW1_SIG", controller.signal);

  const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
  expect(init.signal).toBe(controller.signal);
});
