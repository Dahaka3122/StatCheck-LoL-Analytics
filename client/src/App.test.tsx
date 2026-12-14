import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchProfile } from "./api";
import { App } from "./App";
import type { Profile } from "./types";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    fetchProfile: vi.fn(),
  };
});

vi.mock("./ddragon", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./ddragon")>();
  return {
    ...actual,
    useDDragon: () => ({ version: "14.20.1", championById: { 61: "Orianna" } }),
  };
});

const sampleProfile: Profile = {
  region: "euw1",
  puuid: "p-kestrel",
  gameName: "Kestrel",
  tagLine: "EUW",
  level: 284,
  profileIconId: 4568,
  ranked: [{ queue: "SOLO", tier: "EMERALD", rank: "II", lp: 64, wins: 62, losses: 45, winrate: 58 }],
  topMastery: [{ championId: 61, level: 34, points: 412000 }],
  matches: [],
  nextStart: null,
};

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.resetAllMocks();
});

describe("App navigation, theme, favorites, and recent searches", () => {
  it("switches Dark and Light theme on the search screen", () => {
    renderApp();
    expect(screen.getByRole("heading", { name: "Look up a League of Legends player" })).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("loads a profile, saves favorites and recent searches, returns home, and removes recent items", async () => {
    vi.mocked(fetchProfile).mockResolvedValue(sampleProfile);
    renderApp();

    fireEvent.change(screen.getByLabelText("Riot ID"), { target: { value: "kestrel#euw" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByText("Emerald II")).toBeTruthy();
    expect(fetchProfile).toHaveBeenCalledWith("euw1", "kestrel", "euw");

    const favButton = screen.getByRole("button", { name: "Favorite" });
    fireEvent.click(favButton);
    expect(screen.getByRole("button", { name: "Favorited" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "StatCheck" }));

    const quickAccess = screen.getByLabelText("Saved profiles and recent searches");
    expect(within(quickAccess).getByText("Saved profiles")).toBeTruthy();
    expect(within(quickAccess).getByText("Emerald II")).toBeTruthy();
    expect(within(quickAccess).getByText("Recent searches")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove Kestrel#EUW" }));
    expect(within(quickAccess).getByText("No recent searches yet.")).toBeTruthy();
    expect(within(quickAccess).getByText("Emerald II")).toBeTruthy();
  });

  it("navigates to a clicked participant profile from an expanded match", async () => {
    const profileWithMatch: Profile = {
      ...sampleProfile,
      matches: [
        {
          matchId: "EUW1_99",
          queueId: 420,
          gameMode: "CLASSIC",
          playedAt: 1_000_000,
          durationSec: 1800,
          win: true,
          championName: "Orianna",
          champLevel: 16,
          role: "MIDDLE",
          kills: 8,
          deaths: 2,
          assists: 7,
          kda: 7.5,
          cs: 210,
          csPerMin: 7,
          visionScore: 22,
          damage: 25000,
          gold: 13500,
          items: [0, 0, 0, 0, 0, 0, 3340],
          placement: null,
          teams: [
            { teamId: 100, placement: null, win: true, kills: 15, deaths: 5, assists: 12, gold: 32000, damage: 45000 },
          ],
          participants: [
            {
              name: "Kestrel",
              tag: "EUW",
              isSelf: true,
              championName: "Orianna",
              champLevel: 16,
              teamId: 100,
              placement: null,
              role: "MIDDLE",
              win: true,
              kills: 8,
              deaths: 2,
              assists: 7,
              kda: 7.5,
              cs: 210,
              visionScore: 22,
              damage: 25000,
              damageShare: 55.6,
              gold: 13500,
              items: [0, 0, 0, 0, 0, 0, 3340],
            },
            {
              name: "BlueTop",
              tag: "EUW",
              isSelf: false,
              championName: "Garen",
              champLevel: 16,
              teamId: 100,
              placement: null,
              role: "TOP",
              win: true,
              kills: 7,
              deaths: 3,
              assists: 5,
              kda: 4,
              cs: 190,
              visionScore: 15,
              damage: 20000,
              damageShare: 44.4,
              gold: 12000,
              items: [0, 0, 0, 0, 0, 0, 3340],
            },
          ],
        },
      ],
    };
    const nextProfile: Profile = {
      region: "euw1",
      puuid: "p-bluetop",
      gameName: "BlueTop",
      tagLine: "EUW",
      level: 190,
      profileIconId: 100,
      ranked: [{ queue: "SOLO", tier: "DIAMOND", rank: "IV", lp: 17, wins: 86, losses: 104, winrate: 45 }],
      topMastery: [],
      matches: [],
      nextStart: null,
    };
    vi.mocked(fetchProfile)
      .mockResolvedValueOnce(profileWithMatch)
      .mockResolvedValueOnce(nextProfile);

    renderApp();
    fireEvent.change(screen.getByLabelText("Riot ID"), { target: { value: "Kestrel#EUW" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    fireEvent.click(await screen.findByRole("button", { name: "Details" }));
    fireEvent.click(screen.getByRole("button", { name: "BlueTop" }));

    expect(await screen.findByText("Diamond IV")).toBeTruthy();
    expect(fetchProfile).toHaveBeenNthCalledWith(2, "euw1", "BlueTop", "EUW");
  });
});
