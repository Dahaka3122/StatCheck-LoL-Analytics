import type { Profile } from "./types";

export type Theme = "dark" | "light";

export interface FavoriteProfile {
  region: string;
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIconId: number;
  soloTier?: string;
  soloRank?: string;
  soloLp?: number;
}

export interface RecentSearch {
  region: string;
  name: string;
  tag: string;
}

export const THEME_KEY = "statcheck.theme";
export const FAVORITES_KEY = "statcheck.favorites";
export const RECENT_KEY = "statcheck.recent";
export const MAX_FAVORITES = 8;
export const MAX_RECENT = 6;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode failures.
  }
}

function readJsonArray(key: string): unknown[] {
  const raw = readStorage(key);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/** Reads the persisted UI theme, defaulting to dark. */
export function loadTheme(): Theme {
  return readStorage(THEME_KEY) === "light" ? "light" : "dark";
}

/** Applies the theme attribute on <html> and persists the selection. */
export function applyTheme(theme: Theme): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
  }
  writeStorage(THEME_KEY, theme);
}

/** Loads and validates saved favorite profiles from localStorage. */
export function loadFavorites(): FavoriteProfile[] {
  const result: FavoriteProfile[] = [];
  for (const item of readJsonArray(FAVORITES_KEY)) {
    if (typeof item !== "object" || item === null) continue;
    const rec = item as Record<string, unknown>;
    if (
      !isNonEmptyString(rec.region) ||
      !isNonEmptyString(rec.puuid) ||
      !isNonEmptyString(rec.gameName) ||
      !isNonEmptyString(rec.tagLine) ||
      typeof rec.profileIconId !== "number" ||
      !Number.isFinite(rec.profileIconId)
    ) {
      continue;
    }
    const fav: FavoriteProfile = {
      region: rec.region,
      puuid: rec.puuid,
      gameName: rec.gameName,
      tagLine: rec.tagLine,
      profileIconId: rec.profileIconId,
    };
    if (typeof rec.soloTier === "string") fav.soloTier = rec.soloTier;
    if (typeof rec.soloRank === "string") fav.soloRank = rec.soloRank;
    if (typeof rec.soloLp === "number" && Number.isFinite(rec.soloLp)) fav.soloLp = rec.soloLp;
    result.push(fav);
  }
  return result.slice(0, MAX_FAVORITES);
}

/** Persists favorite profiles to localStorage. */
export function saveFavorites(list: FavoriteProfile[]): void {
  writeStorage(FAVORITES_KEY, JSON.stringify(list.slice(0, MAX_FAVORITES)));
}

/** Returns true when a profile is already in favorites for its region. */
export function isFavorite(list: FavoriteProfile[], region: string, puuid: string): boolean {
  return list.some((fav) => fav.region === region && fav.puuid === puuid);
}

/** Builds a compact FavoriteProfile snapshot from a loaded Profile. */
export function favoriteFromProfile(profile: Profile): FavoriteProfile {
  const solo = profile.ranked.find((entry) => entry.queue === "SOLO");
  const fav: FavoriteProfile = {
    region: profile.region,
    puuid: profile.puuid,
    gameName: profile.gameName,
    tagLine: profile.tagLine,
    profileIconId: profile.profileIconId,
  };
  if (solo) {
    fav.soloTier = solo.tier;
    fav.soloRank = solo.rank;
    fav.soloLp = solo.lp;
  }
  return fav;
}

/** Toggles a profile in the favorites list, keeping at most MAX_FAVORITES entries. */
export function toggleFavoriteProfile(list: FavoriteProfile[], profile: Profile): FavoriteProfile[] {
  if (isFavorite(list, profile.region, profile.puuid)) {
    return list.filter((fav) => !(fav.region === profile.region && fav.puuid === profile.puuid));
  }
  return [favoriteFromProfile(profile), ...list].slice(0, MAX_FAVORITES);
}

/** Refreshes stored metadata if an already-favorited profile was fetched again. */
export function syncFavoriteMetadata(list: FavoriteProfile[], profile: Profile): FavoriteProfile[] {
  if (!isFavorite(list, profile.region, profile.puuid)) return list;
  const next = favoriteFromProfile(profile);
  let changed = false;
  const updated = list.map((fav) => {
    if (fav.region !== profile.region || fav.puuid !== profile.puuid) return fav;
    if (
      fav.gameName === next.gameName &&
      fav.tagLine === next.tagLine &&
      fav.profileIconId === next.profileIconId &&
      fav.soloTier === next.soloTier &&
      fav.soloRank === next.soloRank &&
      fav.soloLp === next.soloLp
    ) {
      return fav;
    }
    changed = true;
    return next;
  });
  return changed ? updated : list;
}

/** Loads and validates recent Riot ID searches from localStorage. */
export function loadRecentSearches(): RecentSearch[] {
  const result: RecentSearch[] = [];
  for (const item of readJsonArray(RECENT_KEY)) {
    if (typeof item !== "object" || item === null) continue;
    const rec = item as Record<string, unknown>;
    if (!isNonEmptyString(rec.region) || !isNonEmptyString(rec.name) || !isNonEmptyString(rec.tag)) {
      continue;
    }
    result.push({ region: rec.region, name: rec.name, tag: rec.tag });
  }
  return result.slice(0, MAX_RECENT);
}

/** Persists recent searches to localStorage. */
export function saveRecentSearches(list: RecentSearch[]): void {
  writeStorage(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
}

/** Prepends a search entry and deduplicates case-insensitively on region, name, and tag. */
export function addRecentSearch(list: RecentSearch[], entry: RecentSearch): RecentSearch[] {
  const key = (item: RecentSearch) =>
    `${item.region.toLowerCase()}:${item.name.toLowerCase()}#${item.tag.toLowerCase()}`;
  const target = key(entry);
  return [entry, ...list.filter((item) => key(item) !== target)].slice(0, MAX_RECENT);
}

/** Removes the recent search at the given index. */
export function removeRecentSearch(list: RecentSearch[], index: number): RecentSearch[] {
  return list.filter((_, i) => i !== index);
}
