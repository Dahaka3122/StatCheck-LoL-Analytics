import { describe, expect, it } from "vitest";
import { MemoryCache } from "../src/cache.js";
import { fakeClock } from "./helpers.js";

describe("MemoryCache", () => {
  it("returns undefined for a missing key", async () => {
    const cache = new MemoryCache();
    expect(await cache.get("nope")).toBeUndefined();
  });

  it("returns a stored value until its TTL expires", async () => {
    const clock = fakeClock();
    const cache = new MemoryCache(clock.now);

    await cache.set("k", { a: 1 }, 1000);

    clock.advance(999);
    expect(await cache.get("k")).toEqual({ a: 1 });

    clock.advance(1);
    expect(await cache.get("k")).toBeUndefined();
  });

  it("overwrites an existing key and restarts its TTL", async () => {
    const clock = fakeClock();
    const cache = new MemoryCache(clock.now);

    await cache.set("k", "old", 1000);
    clock.advance(900);
    await cache.set("k", "new", 1000);
    clock.advance(900);

    expect(await cache.get("k")).toBe("new");
  });

  it("evicts the least recently used entry once full and prunes expired items first", async () => {
    const clock = fakeClock();
    const cache = new MemoryCache(clock.now, 2);

    await cache.set("a", 1, 5000);
    await cache.set("b", 2, 5000);
    expect(await cache.get("a")).toBe(1); // "a" becomes most recently used
    await cache.set("c", 3, 5000);

    expect(await cache.get("a")).toBe(1);
    expect(await cache.get("b")).toBeUndefined();
    expect(await cache.get("c")).toBe(3);

    const pruneCache = new MemoryCache(clock.now, 2);
    await pruneCache.set("expiring", "old", 100);
    await pruneCache.set("live", "keep", 5000);
    clock.advance(100);
    await pruneCache.set("fresh", "new", 5000);

    expect(await pruneCache.get("expiring")).toBeUndefined();
    expect(await pruneCache.get("live")).toBe("keep");
    expect(await pruneCache.get("fresh")).toBe("new");
  });
});
