import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchProfile } from "./api";
import { ProfileHeader } from "./components/ProfileHeader";
import { ProfileMatches } from "./components/ProfileMatches";
import { QuickAccess } from "./components/QuickAccess";
import { SearchBar } from "./components/SearchBar";
import { TopNav } from "./components/TopNav";
import { useDDragon } from "./ddragon";
import {
  addRecentSearch,
  applyTheme,
  isFavorite,
  loadFavorites,
  loadRecentSearches,
  loadTheme,
  removeRecentSearch,
  saveFavorites,
  saveRecentSearches,
  syncFavoriteMetadata,
  toggleFavoriteProfile,
  type Theme,
} from "./storage";

interface Lookup {
  region: string;
  name: string;
  tag: string;
}

export function App() {
  const [lookup, setLookup] = useState<Lookup>();
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [recent, setRecent] = useState(loadRecentSearches);
  const dd = useDDragon();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const { data: profile, error, isFetching, dataUpdatedAt, refetch } = useQuery({
    queryKey: ["profile", lookup],
    queryFn: () => fetchProfile(lookup!.region, lookup!.name, lookup!.tag),
    enabled: lookup !== undefined,
    retry: false,
    staleTime: 2 * 60_000,
  });

  useEffect(() => {
    if (!profile) return;
    setRecent((prev) => {
      const next = addRecentSearch(prev, {
        region: profile.region,
        name: profile.gameName,
        tag: profile.tagLine,
      });
      saveRecentSearches(next);
      return next;
    });
    setFavorites((prev) => {
      const next = syncFavoriteMetadata(prev, profile);
      if (next !== prev) saveFavorites(next);
      return next;
    });
  }, [profile]);

  function handleSearch(region: string, name: string, tag: string) {
    setLookup({ region, name, tag });
  }

  function handleSelectMatchPlayer(region: string, name: string, tag: string) {
    handleSearch(region, name, tag);
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleToggleFavorite() {
    if (!profile) return;
    const next = toggleFavoriteProfile(favorites, profile);
    setFavorites(next);
    saveFavorites(next);
  }

  function handleRemoveRecent(index: number) {
    const next = removeRecentSearch(recent, index);
    setRecent(next);
    saveRecentSearches(next);
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <TopNav
        theme={theme}
        onThemeChange={setTheme}
        showCompactSearch={profile !== undefined}
        loading={isFetching}
        onSearch={handleSearch}
        onGoHome={() => setLookup(undefined)}
      />

      <main className="flex-1">
        {!profile ? (
          <div className="mx-auto flex w-full max-w-[620px] flex-col gap-5 px-4 py-10 sm:px-6 sm:py-12">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[26px]">
                Look up a League of Legends player
              </h1>
              <p className="text-sm text-ink-2">
                Inspect ranked standing, queue performance deltas, and full match breakdowns.
              </p>
            </div>

            <SearchBar variant="hero" loading={isFetching} onSearch={handleSearch} />

            {error && (
              <p
                role="alert"
                className="rounded-[6px] border border-defeat bg-defeat-row px-4 py-3 text-sm text-defeat-text"
              >
                {error.message}
              </p>
            )}

            <QuickAccess
              favorites={favorites}
              recent={recent}
              version={dd.version}
              onSelect={handleSearch}
              onRemoveRecent={handleRemoveRecent}
            />
          </div>
        ) : (
          <div className="mx-auto w-full max-w-5xl border-b border-line bg-surface md:border-x">
            {error && (
              <p role="alert" className="border-b border-defeat bg-defeat-row px-5 py-3 text-sm text-defeat-text">
                {error.message}
              </p>
            )}
            <ProfileHeader
              profile={profile}
              version={dd.version}
              updatedAt={dataUpdatedAt || undefined}
              isFavorite={isFavorite(favorites, profile.region, profile.puuid)}
              isRefreshing={isFetching}
              onToggleFavorite={handleToggleFavorite}
              onRefresh={() => void refetch()}
            />
            <ProfileMatches
              key={`${profile.region}:${profile.puuid}`}
              profile={profile}
              dd={dd}
              onSelectPlayer={(name, tag) => handleSelectMatchPlayer(profile.region, name, tag)}
            />
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-line bg-surface px-4 py-3.5 text-center text-xs text-muted">
        StatCheck isn't endorsed by Riot Games. League of Legends © Riot Games, Inc.
      </footer>
    </div>
  );
}
