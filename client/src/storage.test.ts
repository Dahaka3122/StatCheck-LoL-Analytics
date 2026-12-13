import { afterEach, describe, expect, it } from "vitest";
import {
  addRecentSearch,
  applyTheme,
  FAVORITES_KEY,
  isFavorite,
  loadFavorites,
  loadRecentSearches,
  loadTheme,
  MAX_FAVORITES,
  MAX_RECENT,
  RECENT_KEY,
  removeRecentSearch,
  saveFavorites,
  saveRecentSearches,
  syncFavoriteMetadata,
  THEME_KEY,
  toggleFavoriteProfile,
} from "./storage";
import type { Profile } from "./types";

const makeProfile = (overrides: Partial<Profile> = {}): Profile => ({
  region: "euw1",
  gameName: "Kestrel",
  tagLine: "EUW",
  puuid: "puuid-1",
  level: 284,
  profileIconId: 4568,
  ranked: [
    { queue: "SOLO", tier: "EMERALD", rank: "II", lp: 64, wins: 62, losses: 45, winrate: 58 },
    { queue: "FLEX", tier: "PLATINUM", rank: "I", lp: 28, wins: 14, losses: 13, winrate: 52 },
  ],
  topMastery: [],
  matches: [],
  nextStart: null,
  ...overrides,
});

afterEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("theme storage", () => {
  it("defaults to dark and persists light or dark selections", () => {
    expect(loadTheme()).toBe("dark");

    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
    expect(loadTheme()).toBe("light");

    window.localStorage.setItem(THEME_KEY, "invalid");
    expect(loadTheme()).toBe("dark");
  });
});

describe("favorites storage", () => {
  it("toggles, snapshots solo rank, deduplicates, and caps at MAX_FAVORITES", () => {
    let list = loadFavorites();
    const kestrel = makeProfile();

    list = toggleFavoriteProfile(list, kestrel);
    expect(isFavorite(list, "euw1", "puuid-1")).toBe(true);
    expect(list[0]).toMatchObject({
      region: "euw1",
      gameName: "Kestrel",
      tagLine: "EUW",
      profileIconId: 4568,
      soloTier: "EMERALD",
      soloRank: "II",
      soloLp: 64,
    });

    list = toggleFavoriteProfile(list, kestrel);
    expect(list).toHaveLength(0);

    for (let i = 0; i < MAX_FAVORITES + 2; i++) {
      list = toggleFavoriteProfile(list, makeProfile({ puuid: `p-${i}`, gameName: `User${i}` }));
    }
    expect(list).toHaveLength(MAX_FAVORITES);
    expect(list[0]?.puuid).toBe(`p-${MAX_FAVORITES + 1}`);

    saveFavorites(list);
    expect(loadFavorites()).toHaveLength(MAX_FAVORITES);
  });

  it("syncs updated metadata only when a favorited profile changes", () => {
    const kestrel = makeProfile();
    const list = toggleFavoriteProfile([], kestrel);

    expect(syncFavoriteMetadata(list, kestrel)).toBe(list);
    expect(syncFavoriteMetadata(list, makeProfile({ puuid: "other" }))).toBe(list);

    const updated = syncFavoriteMetadata(
      list,
      makeProfile({
        profileIconId: 9999,
        ranked: [{ queue: "SOLO", tier: "DIAMOND", rank: "IV", lp: 12, wins: 70, losses: 50, winrate: 58 }],
      }),
    );
    expect(updated).not.toBe(list);
    expect(updated[0]).toMatchObject({ profileIconId: 9999, soloTier: "DIAMOND", soloRank: "IV", soloLp: 12 });
  });

  it("ignores corrupt or malformed localStorage data", () => {
    window.localStorage.setItem(FAVORITES_KEY, "{not-json");
    expect(loadFavorites()).toEqual([]);

    window.localStorage.setItem(
      FAVORITES_KEY,
      JSON.stringify([
        { region: "euw1", puuid: "", gameName: "Bad", tagLine: "1", profileIconId: 1 },
        { region: "euw1", puuid: "ok", gameName: "Good", tagLine: "EUW", profileIconId: "nan" },
        { region: "euw1", puuid: "valid", gameName: "Valid", tagLine: "EUW", profileIconId: 10 },
      ]),
    );
    expect(loadFavorites()).toEqual([
      { region: "euw1", puuid: "valid", gameName: "Valid", tagLine: "EUW", profileIconId: 10 },
    ]);
  });
});

describe("recent searches storage", () => {
  it("deduplicates case-insensitively, caps at MAX_RECENT, and removes by index", () => {
    let recent = addRecentSearch([], { region: "euw1", name: "Kestrel", tag: "EUW" });
    recent = addRecentSearch(recent, { region: "kr", name: "Hide on bush", tag: "KR1" });
    recent = addRecentSearch(recent, { region: "EUW1", name: "kestrel", tag: "euw" });

    expect(recent).toEqual([
      { region: "EUW1", name: "kestrel", tag: "euw" },
      { region: "kr", name: "Hide on bush", tag: "KR1" },
    ]);

    for (let i = 0; i < MAX_RECENT + 2; i++) {
      recent = addRecentSearch(recent, { region: "na1", name: `P${i}`, tag: "NA1" });
    }
    expect(recent).toHaveLength(MAX_RECENT);

    recent = removeRecentSearch(recent, 1);
    expect(recent).toHaveLength(MAX_RECENT - 1);

    saveRecentSearches(recent);
    expect(loadRecentSearches()).toEqual(recent);
  });

  it("ignores malformed recent search entries", () => {
    window.localStorage.setItem(RECENT_KEY, "null");
    expect(loadRecentSearches()).toEqual([]);

    window.localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([{ region: "euw1", name: "Ok", tag: "EUW" }, { region: "euw1", name: 123, tag: "X" }]),
    );
    expect(loadRecentSearches()).toEqual([{ region: "euw1", name: "Ok", tag: "EUW" }]);
  });
});
