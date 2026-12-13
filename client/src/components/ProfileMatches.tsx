import { useEffect, useRef, useState } from "react";
import { fetchMatches } from "../api";
import type { DDragon } from "../ddragon";
import type { Profile } from "../types";
import { MasteryList } from "./MasteryList";
import { MatchComparison } from "./MatchComparison";
import { MatchList } from "./MatchList";
import { RankedCard } from "./RankedCard";

export function ProfileMatches({ profile, dd }: { profile: Profile; dd: DDragon }) {
  const [matches, setMatches] = useState(profile.matches);
  const [nextStart, setNextStart] = useState(profile.nextStart);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const pending = useRef<AbortController>();
  useEffect(() => () => pending.current?.abort(), []);

  async function loadMore() {
    if (pending.current || nextStart === null || matches.length >= 100) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    try {
      const page = await fetchMatches(profile.region, profile.puuid, nextStart, controller.signal);
      if (controller.signal.aborted) return;
      setMatches((current) =>
        [...new Map([...current, ...page.matches].map((match) => [match.matchId, match])).values()]
          .sort((a, b) => b.playedAt - a.playedAt)
          .slice(0, 100),
      );
      setNextStart(page.nextStart);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load matches");
    } finally {
      if (!controller.signal.aborted) {
        pending.current = undefined;
        setLoading(false);
      }
    }
  }

  return (
    <>
      <section
        className="grid grid-cols-1 border-b border-line bg-surface md:grid-cols-3"
        aria-label="Ranked and Top Mastery"
      >
        <RankedCard ranked={profile.ranked} />
        <MasteryList mastery={profile.topMastery} dd={dd} />
      </section>
      <MatchComparison matches={matches} />
      <MatchList matches={matches} version={dd.version}>
        <div className="mt-3.5 flex flex-col items-center gap-1.5 text-center text-xs">
          {error && (
            <p role="alert" className="font-medium text-defeat-text">
              {error}
            </p>
          )}
          {nextStart !== null && matches.length < 100 ? (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadMore()}
                className="cursor-pointer rounded-[6px] bg-action px-5 py-2 text-xs font-bold text-on-action transition hover:brightness-105 disabled:opacity-60"
              >
                {loading ? "Loading…" : "Load more"}
              </button>
              <span className="text-[11.5px] text-muted">Showing {matches.length} of up to 100 loaded matches</span>
            </>
          ) : (
            <p role="status" className="text-muted">
              {matches.length >= 100 ? "History limit reached (100 matches)." : "No more matches."}
            </p>
          )}
        </div>
      </MatchList>
    </>
  );
}
