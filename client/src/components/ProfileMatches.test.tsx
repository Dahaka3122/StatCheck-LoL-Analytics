import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchMatches } from "../api";
import type { MatchSummary, Profile } from "../types";
import { ProfileMatches } from "./ProfileMatches";

vi.mock("../api", () => ({ fetchMatches: vi.fn() }));
const dd = { version: "test", championById: {} };
const match = (i: number, overrides: Partial<MatchSummary> = {}): MatchSummary => ({
  matchId: `m${i}`, queueId: 420, gameMode: "CLASSIC", playedAt: 1000 - i, durationSec: 1200,
  win: true, championName: "Ahri", champLevel: 18, role: "MIDDLE", kills: 5, deaths: 2,
  assists: 5, kda: 5, cs: 120, csPerMin: 6, visionScore: 20, damage: 10000, gold: 10000,
  items: [], placement: null, participants: [], teams: [],
  ...overrides,
});
const page = (start: number, count = 10, overrides: Partial<MatchSummary> = {}) =>
  Array.from({ length: count }, (_, i) => match(start + i, overrides));
const profile: Profile = { region: "euw1", puuid: "p1", gameName: "Tester", tagLine: "EUW", level: 1, profileIconId: 1, ranked: [], topMastery: [], matches: page(0), nextStart: 10 };
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("ProfileMatches", () => {
  it("appends ten matches and updates the comparison", async () => {
    vi.mocked(fetchMatches).mockResolvedValue({ matches: page(10), nextStart: 20 });
    render(<ProfileMatches profile={profile} dd={dd} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText(/Latest 10 vs previous 10/);
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(20);
    expect(fetchMatches).toHaveBeenCalledWith("euw1", "p1", 10, expect.any(AbortSignal));
  });
  it("blocks repeated clicks, retains history on failure and retries the same offset", async () => {
    let reject!: (error: Error) => void;
    vi.mocked(fetchMatches).mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }))
      .mockResolvedValueOnce({ matches: page(10, 3), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    const loading = screen.getByRole("button", { name: "Loading…" }) as HTMLButtonElement;
    expect(loading.disabled).toBe(true);
    fireEvent.click(loading);
    expect(fetchMatches).toHaveBeenCalledTimes(1);
    reject(new Error("Try again"));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Try again");
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("No more matches.");
    expect(fetchMatches).toHaveBeenLastCalledWith("euw1", "p1", 10, expect.any(AbortSignal));
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(13);
  });
  it("deduplicates overlapping pages and reaches the 100-match limit", async () => {
    vi.mocked(fetchMatches).mockResolvedValueOnce({ matches: [match(9), ...page(10, 9)], nextStart: 20 });
    const { unmount } = render(<ProfileMatches profile={profile} dd={dd} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(19));
    unmount();
    vi.mocked(fetchMatches).mockResolvedValueOnce({ matches: page(90), nextStart: null });
    render(<ProfileMatches profile={{ ...profile, matches: page(0, 90), nextStart: 90 }} dd={dd} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("History limit reached (100 matches).");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(100);
  });
  it("aborts an old request and resets history when the profile key changes", async () => {
    let resolve!: (value: Awaited<ReturnType<typeof fetchMatches>>) => void;
    vi.mocked(fetchMatches).mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    const { rerender } = render(<ProfileMatches key="p1" profile={profile} dd={dd} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    const signal = vi.mocked(fetchMatches).mock.calls[0]?.[3];
    rerender(<ProfileMatches key="p2" profile={{ ...profile, puuid: "p2" }} dd={dd} />);
    expect(signal?.aborted).toBe(true);
    resolve({ matches: page(10), nextStart: null });
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(10));
    expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
  });
  it("immediately fetches matches for a selected queue tab, paginates Load more, and caches switching back", async () => {
    vi.mocked(fetchMatches)
      .mockResolvedValueOnce({ matches: page(100, 10, { queueId: 420, championName: "Lux" }), nextStart: 10 })
      .mockResolvedValueOnce({ matches: page(110, 4, { queueId: 420, championName: "Lux" }), nextStart: null });
    render(<ProfileMatches profile={{ ...profile, matches: page(0, 10, { queueId: 450, gameMode: "ARAM" }) }} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked Solo" }));
    await waitFor(() => expect(screen.getAllByAltText("Lux")).toHaveLength(10));
    expect(fetchMatches).toHaveBeenNthCalledWith(1, "euw1", "p1", 0, expect.any(AbortSignal), 420);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("No more matches.");
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 10, expect.any(AbortSignal), 420);
    expect(screen.getAllByAltText("Lux")).toHaveLength(14);

    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getAllByAltText("Ahri")).toHaveLength(10);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked Solo" }));
    expect(screen.getAllByAltText("Lux")).toHaveLength(14);
    expect(fetchMatches).toHaveBeenCalledTimes(2);
  });
  it("shows fewer than 10 queue matches with No more matches and keeps tabs visible when empty", async () => {
    vi.mocked(fetchMatches)
      .mockResolvedValueOnce({ matches: page(200, 3, { queueId: 440, championName: "Jinx" }), nextStart: null })
      .mockResolvedValueOnce({ matches: [], nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked Flex" }));
    await waitFor(() => expect(screen.getAllByAltText("Jinx")).toHaveLength(3));
    expect(fetchMatches).toHaveBeenNthCalledWith(1, "euw1", "p1", 0, expect.any(AbortSignal), 440);
    expect(screen.getByText("No more matches.")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Arena" }));
    expect(await screen.findByText("No Arena matches found.")).toBeTruthy();
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 0, expect.any(AbortSignal), [1700, 1710, 1750]);
    expect(screen.getByRole("tab", { name: "All" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(10);
  });
  it("aborts the previous queue fetch on rapid tab switching", async () => {
    let resolveSolo!: (value: Awaited<ReturnType<typeof fetchMatches>>) => void;
    vi.mocked(fetchMatches)
      .mockImplementationOnce(() => new Promise((done) => { resolveSolo = done; }))
      .mockResolvedValueOnce({ matches: page(300, 2, { queueId: 450, gameMode: "ARAM", championName: "Ziggs" }), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked Solo" }));
    const firstSignal = vi.mocked(fetchMatches).mock.calls[0]?.[3];
    fireEvent.click(screen.getByRole("tab", { name: "ARAM" }));
    expect(firstSignal?.aborted).toBe(true);

    await waitFor(() => expect(screen.getAllByAltText("Ziggs")).toHaveLength(2));
    resolveSolo({ matches: page(400, 1, { queueId: 420 }), nextStart: null });
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 0, expect.any(AbortSignal), [450, 2400]);
    expect(screen.getAllByAltText("Ziggs")).toHaveLength(2);
  });
  it("shows Retry on failed initial queue load and retries offset 0", async () => {
    vi.mocked(fetchMatches)
      .mockRejectedValueOnce(new Error("Server busy"))
      .mockResolvedValueOnce({ matches: page(500, 2, { queueId: 420, championName: "Orianna" }), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked Solo" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Server busy");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getAllByAltText("Orianna")).toHaveLength(2));
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 0, expect.any(AbortSignal), 420);
  });
  it("requests both ARAM and ARAM: Mayhem queues when the ARAM tab is selected and paginates Load more", async () => {
    const mixedFirstPage = [
      ...page(600, 5, { queueId: 450, gameMode: "ARAM", championName: "Lux" }),
      ...page(610, 5, { queueId: 2400, gameMode: "ARAM", championName: "Jinx" }),
    ];
    vi.mocked(fetchMatches)
      .mockResolvedValueOnce({ matches: mixedFirstPage, nextStart: 10 })
      .mockResolvedValueOnce({ matches: page(620, 2, { queueId: 2400, gameMode: "ARAM", championName: "Sona" }), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "ARAM" }));
    await waitFor(() => expect(screen.getAllByAltText("Jinx")).toHaveLength(5));
    expect(screen.getAllByAltText("Lux")).toHaveLength(5);
    expect(fetchMatches).toHaveBeenNthCalledWith(1, "euw1", "p1", 0, expect.any(AbortSignal), [450, 2400]);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("No more matches.");
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 10, expect.any(AbortSignal), [450, 2400]);
    expect(screen.getAllByAltText("Sona")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(12);
  });
  it("requests both Arena 2x8 and Arena 3x6 queues when the Arena tab is selected and paginates Load more", async () => {
    const mixedFirstPage = [
      ...page(700, 5, { queueId: 1700, gameMode: "CHERRY", championName: "Vi" }),
      ...page(710, 5, { queueId: 1750, gameMode: "CHERRY", championName: "Brand" }),
    ];
    vi.mocked(fetchMatches)
      .mockResolvedValueOnce({ matches: mixedFirstPage, nextStart: 10 })
      .mockResolvedValueOnce({ matches: page(720, 2, { queueId: 1750, gameMode: "CHERRY", championName: "Sett" }), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Arena" }));
    await waitFor(() => expect(screen.getAllByAltText("Brand")).toHaveLength(5));
    expect(screen.getAllByAltText("Vi")).toHaveLength(5);
    expect(fetchMatches).toHaveBeenNthCalledWith(1, "euw1", "p1", 0, expect.any(AbortSignal), [1700, 1710, 1750]);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("No more matches.");
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 10, expect.any(AbortSignal), [1700, 1710, 1750]);
    expect(screen.getAllByAltText("Sett")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(12);
  });
  it("requests queue 710 when the Ranked 5s tab is selected and paginates Load more", async () => {
    vi.mocked(fetchMatches)
      .mockResolvedValueOnce({ matches: page(800, 10, { queueId: 710, gameMode: "CLASSIC", championName: "Jinx" }), nextStart: 10 })
      .mockResolvedValueOnce({ matches: page(810, 2, { queueId: 710, gameMode: "CLASSIC", championName: "Sivir" }), nextStart: null });
    render(<ProfileMatches profile={profile} dd={dd} />);

    fireEvent.click(screen.getByRole("tab", { name: "Ranked 5s" }));
    await waitFor(() => expect(screen.getAllByAltText("Jinx")).toHaveLength(10));
    expect(fetchMatches).toHaveBeenNthCalledWith(1, "euw1", "p1", 0, expect.any(AbortSignal), 710);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("No more matches.");
    expect(fetchMatches).toHaveBeenNthCalledWith(2, "euw1", "p1", 10, expect.any(AbortSignal), 710);
    expect(screen.getAllByAltText("Sivir")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Details" })).toHaveLength(12);
  });
});
