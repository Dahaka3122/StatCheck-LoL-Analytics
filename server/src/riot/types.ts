import { z } from "zod";

// zod schemas validate what Riot actually sends us at runtime, and give us
// TypeScript types for free via z.infer. Unknown extra fields are ignored.

export const accountSchema = z.object({
  puuid: z.string(),
  gameName: z.string(),
  tagLine: z.string(),
});
export type RiotAccount = z.infer<typeof accountSchema>;

export const summonerSchema = z.object({
  profileIconId: z.number(),
  summonerLevel: z.number(),
});
export type RiotSummoner = z.infer<typeof summonerSchema>;

export const leagueEntrySchema = z.object({
  queueType: z.string(), // e.g. RANKED_SOLO_5x5, RANKED_FLEX_SR
  tier: z.string(),
  rank: z.string(),
  leaguePoints: z.number(),
  wins: z.number(),
  losses: z.number(),
});
export type RiotLeagueEntry = z.infer<typeof leagueEntrySchema>;

export const masterySchema = z.object({
  championId: z.number(),
  championLevel: z.number(),
  championPoints: z.number(),
});
export type RiotMastery = z.infer<typeof masterySchema>;

export const perkSelectionSchema = z.object({
  perk: z.number(),
  var1: z.number().optional(),
  var2: z.number().optional(),
  var3: z.number().optional(),
});
export type RiotPerkSelection = z.infer<typeof perkSelectionSchema>;

export const perkStyleSchema = z.object({
  description: z.string(),
  style: z.number(),
  selections: z.array(perkSelectionSchema),
});
export type RiotPerkStyle = z.infer<typeof perkStyleSchema>;

export const perksSchema = z.object({
  statPerks: z
    .object({
      defense: z.number(),
      flex: z.number(),
      offense: z.number(),
    })
    .optional(),
  styles: z.array(perkStyleSchema),
});
export type RiotPerks = z.infer<typeof perksSchema>;

export const challengesSchema = z.object({
  soloKills: z.number().optional(),
  turretPlatesTaken: z.number().optional(),
  laningPhaseGoldExpAdvantage: z.number().optional(),
  maxCsAdvantageOnLaneOpponent: z.number().optional(),
  effectiveHealAndShielding: z.number().optional(),
  damageTakenOnTeamPercentage: z.number().optional(),
  killParticipation: z.number().optional(),
  teamDamagePercentage: z.number().optional(),
});
export type RiotParticipantChallenges = z.infer<typeof challengesSchema>;

export const objectiveSchema = z.object({
  first: z.boolean(),
  kills: z.number(),
});
export type RiotObjective = z.infer<typeof objectiveSchema>;

export const teamSchema = z.object({
  teamId: z.number(),
  win: z.boolean(),
  objectives: z
    .object({
      baron: objectiveSchema.optional(),
      champion: objectiveSchema.optional(),
      dragon: objectiveSchema.optional(),
      horde: objectiveSchema.optional(),
      inhibitor: objectiveSchema.optional(),
      riftHerald: objectiveSchema.optional(),
      tower: objectiveSchema.optional(),
    })
    .optional(),
});
export type RiotTeam = z.infer<typeof teamSchema>;

export const participantSchema = z.object({
  puuid: z.string(),
  riotIdGameName: z.string().optional(),
  riotIdTagline: z.string().optional(),
  championName: z.string(),
  champLevel: z.number(),
  teamId: z.number(),
  teamPosition: z.string().optional(),
  // Arena only: which duo the player is in (1-based) and where that duo finished.
  playerSubteamId: z.number().optional(),
  subteamPlacement: z.number().optional(),
  win: z.boolean(),
  kills: z.number(),
  deaths: z.number(),
  assists: z.number(),
  totalMinionsKilled: z.number(),
  neutralMinionsKilled: z.number(),
  visionScore: z.number(),
  totalDamageDealtToChampions: z.number(),
  physicalDamageDealtToChampions: z.number().optional(),
  magicDamageDealtToChampions: z.number().optional(),
  trueDamageDealtToChampions: z.number().optional(),
  totalDamageTaken: z.number().optional(),
  damageSelfMitigated: z.number().optional(),
  totalTimeSpentDead: z.number().optional(),
  firstBloodKill: z.boolean().optional(),
  firstBloodAssist: z.boolean().optional(),
  doubleKills: z.number().optional(),
  tripleKills: z.number().optional(),
  quadraKills: z.number().optional(),
  pentaKills: z.number().optional(),
  totalHealsOnTeammates: z.number().optional(),
  totalDamageShieldedOnTeammates: z.number().optional(),
  timeCCingOthers: z.number().optional(),
  damageDealtToObjectives: z.number().optional(),
  damageDealtToTurrets: z.number().optional(),
  turretTakedowns: z.number().optional(),
  inhibitorTakedowns: z.number().optional(),
  dragonKills: z.number().optional(),
  baronKills: z.number().optional(),
  wardsPlaced: z.number().optional(),
  wardsKilled: z.number().optional(),
  detectorWardsPlaced: z.number().optional(),
  goldEarned: z.number(),
  goldSpent: z.number().optional(),
  champExperience: z.number().optional(),
  gameEndedInEarlySurrender: z.boolean().optional(),
  gameEndedInSurrender: z.boolean().optional(),
  summoner1Id: z.number().optional(),
  summoner2Id: z.number().optional(),
  perks: perksSchema.optional(),
  challenges: challengesSchema.optional(),
  item0: z.number(),
  item1: z.number(),
  item2: z.number(),
  item3: z.number(),
  item4: z.number(),
  item5: z.number(),
  item6: z.number(),
});
export type RiotParticipant = z.infer<typeof participantSchema>;

export const matchSchema = z.object({
  metadata: z.object({ matchId: z.string() }),
  info: z.object({
    gameCreation: z.number(),
    gameDuration: z.number(), // seconds
    queueId: z.number(),
    gameMode: z.string(),
    participants: z.array(participantSchema),
    teams: z.array(teamSchema).optional(),
  }),
});
export type RiotMatch = z.infer<typeof matchSchema>;
