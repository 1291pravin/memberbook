import { describe, expect, it } from "vitest";
import { CHUNK_RELOAD_WINDOW_MS, canReloadForChunkError, isChunkLoadError } from "../../app/utils/chunk-reload";

describe("chunk reload after a deploy", () => {
  it("spots chunk load failures from each browser", () => {
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://memberbook.in/_nuxt/BBl60Gxy.js"))).toBe(true);
    expect(isChunkLoadError("error loading dynamically imported module: https://memberbook.in/_nuxt/x.js")).toBe(true);
    expect(isChunkLoadError(new Error("Unable to preload CSS for /_nuxt/a.css"))).toBe(true);
  });

  it("leaves other errors alone", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isChunkLoadError("Failed to fetch")).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  it("reloads at most once per window", () => {
    const now = 1_800_000_000_000;
    expect(canReloadForChunkError(null, now)).toBe(true);
    expect(canReloadForChunkError("garbage", now)).toBe(true);
    expect(canReloadForChunkError(String(now - 1000), now)).toBe(false);
    expect(canReloadForChunkError(String(now - CHUNK_RELOAD_WINDOW_MS + 1), now)).toBe(false);
    expect(canReloadForChunkError(String(now - CHUNK_RELOAD_WINDOW_MS), now)).toBe(true);
    expect(canReloadForChunkError(String(now + 60_000), now)).toBe(true);
  });
});
