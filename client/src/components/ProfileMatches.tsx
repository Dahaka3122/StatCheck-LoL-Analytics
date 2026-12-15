import { useEffect, useMemo, useRef, useState } from "react";
import { fetchMatches } from "../api";
import type { DDragon } from "../ddragon";
import type { MatchSummary, Profile } from "../types";
import { MasteryList } from "./MasteryList";
import { MatchComparison } from "./MatchComparison";
import { MatchList, QUEUE_TABS, type QueueFilterValue } from "./MatchList";
import { RankedCard } from "./RankedCard";

interface QueueHistory {
  matches: MatchSummary[];
  nextStart: number | null;
  loaded: boolean;
}

function createInitialHistories(profile: Profile): Record<QueueFilterValue, QueueHistory> {
  return {
    ALL: { matches: profile.matches, nextStart: profile.nextStart, loaded: true },
    "Ranked Solo": { matches: [], nextStart: 0, loaded: false },
    "Ranked Flex": { matches: [], nextStart: 0, loaded: false },
    "Ranked 5s": { matches: [], nextStart: 0, loaded: false },
    ARAM: { matches: [], nextStart: 0, loaded: false },
    Arena: { matches: [], nextStart: 0, loaded: false },
  };
}

export function ProfileMatches({
  profile,
  dd,
  onSelectPlayer,
}: {
  profile: Profile;
  dd: DDragon;
  onSelectPlayer?: (name: string, tag: string) => void;
}) {
  const [histories, setHistories] = useState<Record<QueueFilterValue, QueueHistory>>(() =>
    createInitialHistories(profile),
  );
  const [activeQueue, setActiveQueue] = useState<QueueFilterValue>("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const pending = useRef<AbortController>();
  useEffect(() => () => pending.current?.abort(), []);

  async function fetchPage(queue: QueueFilterValue, start: number) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    const queueId = QUEUE_TABS.find((t) => t.value === queue)?.queueId;
    try {
      const page =
        queueId === undefined
          ? await fetchMatches(profile.region, profile.puuid, start, controller.signal)
          : await fetchMatches(profile.region, profile.puuid, start, controller.signal, queueId);
      if (controller.signal.aborted) return;
      setHistories((prev) => {
        const current = prev[queue];
        const merged = [
          ...new Map([...current.matches, ...page.matches].map((match) => [match.matchId, match])).values(),
        ]
          .sort((a, b) => b.playedAt - a.playedAt)
          .slice(0, 100);
        return {
          ...prev,
          [queue]: {
            matches: merged,
            nextStart: page.nextStart,
            loaded: true,
          },
        };
      });
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load matches");
    } finally {
      if (pending.current === controller) {
        pending.current = undefined;
        setLoading(false);
      }
    }
  }

  function handleQueueChange(queue: QueueFilterValue) {
    if (queue === activeQueue) {
      if (!histories[queue].loaded && !pending.current) {
        void fetchPage(queue, 0);
      }
      return;
    }
    pending.current?.abort();
    pending.current = undefined;
    setLoading(false);
    setActiveQueue(queue);
    setError(undefined);
    if (!histories[queue].loaded) {
      void fetchPage(queue, 0);
    }
  }

  function loadMore() {
    const current = histories[activeQueue];
    if (pending.current || !current.loaded || current.nextStart === null || current.matches.length >= 100) return;
    void fetchPage(activeQueue, current.nextStart);
  }

  const activeHistory = histories[activeQueue];
  const hasAnyMatches = Object.values(histories).some((h) => h.matches.length > 0);
  const comparisonMatches = useMemo(
    () =>
      [
        ...new Map(
          Object.values(histories)
            .flatMap((history) => history.matches)
            .map((match) => [match.matchId, match]),
        ).values(),
      ].sort((a, b) => b.playedAt - a.playedAt),
    [histories],
  );

  return (
    <>
      <section
        className="grid grid-cols-1 border-b border-line bg-surface md:grid-cols-3"
        aria-label="Ranked and Top Mastery"
      >
        <RankedCard ranked={profile.ranked} />
        <MasteryList mastery={profile.topMastery} dd={dd} />
      </section>
      <MatchComparison matches={comparisonMatches} />
      <MatchList
        matches={activeHistory.matches}
        version={dd.version}
        queueFilter={activeQueue}
        onQueueFilterChange={handleQueueChange}
        loadingMatches={loading && !activeHistory.loaded}
        hasAnyMatches={hasAnyMatches}
        onSelectPlayer={onSelectPlayer}
      >
        <div className="mt-3.5 flex flex-col items-center gap-1.5 text-center text-xs">
          {error && (
            <p role="alert" className="font-medium text-defeat-text">
              {error}
            </p>
          )}
          {!activeHistory.loaded ? (
            !loading &&
            error && (
              <button
                type="button"
                onClick={() => void fetchPage(activeQueue, 0)}
                className="cursor-pointer rounded-[6px] bg-action px-5 py-2 text-xs font-bold text-on-action transition hover:brightness-105"
              >
                Retry
              </button>
            )
          ) : activeHistory.nextStart !== null && activeHistory.matches.length < 100 ? (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={loadMore}
                className="cursor-pointer rounded-[6px] bg-action px-5 py-2 text-xs font-bold text-on-action transition hover:brightness-105 disabled:opacity-60"
              >
                {loading ? "Loading…" : "Load more"}
              </button>
              <span className="text-[11.5px] text-muted">
                Showing {activeHistory.matches.length} of up to 100 loaded matches
              </span>
            </>
          ) : (
            activeHistory.matches.length > 0 && (
              <p role="status" className="text-muted">
                {activeHistory.matches.length >= 100 ? "History limit reached (100 matches)." : "No more matches."}
              </p>
            )
          )}
        </div>
      </MatchList>
    </>
  );
}
