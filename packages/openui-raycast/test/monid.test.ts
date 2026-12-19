import { describe, expect, it } from "vitest";
import { createMonid, estimateCost, MONID_URL } from "../src/tools/monid";

type Route = (body: any) => { status: number; json: unknown };
function fakeMonid(routes: Record<string, Route | Route[]>) {
  const log: { method: string; path: string; body: any; auth: string }[] = [];
  const counters: Record<string, number> = {};
  const fetch = (async (url: string, init: RequestInit) => {
    const path = url.slice(MONID_URL.length);
    const key = `${init.method} ${path.replace(/\/v1\/runs\/.+$/, "/v1/runs/:id")}`;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    log.push({ method: String(init.method), path, body, auth: (init.headers as Record<string, string>).authorization });
    const r = routes[key];
    if (!r) return new Response(JSON.stringify({ code: 404, message: "not found" }), { status: 404 });
    const handler = Array.isArray(r) ? r[Math.min((counters[key] = (counters[key] ?? -1) + 1), r.length - 1)] : r;
    const { status, json } = handler(body);
    return new Response(JSON.stringify(json), { status });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, log };
}

const tweetPrice = { type: "PER_CALL", amount: 0.003, currency: "USD" };

describe("Monid tools", () => {
  it("search_x_posts: prices the endpoint, runs it, and returns clean posts", async () => {
    const { fetch, log } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: tweetPrice, inputSchema: {} } }),
      "POST /v1/run": () => ({
        status: 200,
        json: {
          status: "COMPLETED",
          output: [{ text: "Raycast 2.18 is out", author: { userName: "raycast" }, url: "https://x.com/raycast/1", likeCount: 42, retweetCount: 3 }],
          providerResponse: { httpStatus: 200 },
          billing: { actualCost: { value: 3000, unit: "MICRO_DOLLAR", currency: "USD" } },
          resultCount: 1,
        },
      }),
    });
    const costs: unknown[] = [];
    const monid = createMonid({ apiKey: "test-key", fetch, onCost: (c) => costs.push(c) });
    const r: any = await monid.tools.search_x_posts({ query: "raycast", maxItems: 5 });
    expect(r.items).toEqual([{ text: "Raycast 2.18 is out", author: "raycast", url: "https://x.com/raycast/1", likes: 42, reposts: 3, createdAt: "" }]);
    expect(r.costUsd).toBeCloseTo(0.003);
    expect(log.map((l) => `${l.method} ${l.path}`)).toEqual(["POST /v1/inspect", "POST /v1/run"]);
    expect(log[1].body).toEqual({ provider: "apify", endpoint: "/apidojo/tweet-scraper", input: { searchTerms: ["raycast"], maxItems: 5 } });
    expect(log.every((l) => l.auth === "Bearer test-key")).toBe(true);
    expect(costs).toHaveLength(1);
  });

  it("search_x_posts: a provider failure throws, so the screen shows it failed (not an empty list)", async () => {
    const { fetch } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: tweetPrice } }),
      "POST /v1/run": () => ({
        status: 200,
        json: { status: "COMPLETED", output: null, providerResponse: { httpStatus: 429, error: { message: "Too many requests" } }, billing: { actualCost: { value: 0 } } },
      }),
    });
    const monid = createMonid({ apiKey: "k", fetch });
    await expect(monid.tools.search_x_posts({ query: "raycast" })).rejects.toThrow("X search failed (the scraper answered 429): Too many requests");
  });

  it("polls an async (202) run until it completes", async () => {
    const { fetch, log } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: tweetPrice } }),
      "POST /v1/run": () => ({ status: 202, json: { runId: "01ABC", status: "RUNNING" } }),
      "GET /v1/runs/:id": [
        () => ({ status: 200, json: { runId: "01ABC", status: "RUNNING" } }),
        () => ({ status: 200, json: { runId: "01ABC", status: "COMPLETED", output: { items: [] }, cost: { value: 0.003, currency: "USD" }, providerResponse: { httpStatus: 200 } } }),
      ],
    });
    const monid = createMonid({ apiKey: "k", fetch, pollMs: 1 });
    const r = await monid.run("apify", "/apidojo/tweet-scraper", { searchTerms: ["x"] });
    expect(r.ok).toBe(true);
    expect(r.costUsd).toBe(0.003);
    expect(log.filter((l) => l.method === "GET").map((l) => l.path)).toEqual(["/v1/runs/01ABC", "/v1/runs/01ABC"]);
  });

  it("refuses a run priced over the user's limit, without running it", async () => {
    const { fetch, log } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: { type: "PER_RESULT", amount: 0.01, flatFee: 0.002, currency: "USD" } } }),
    });
    const monid = createMonid({ apiKey: "k", fetch, maxCostUsd: 0.05 });
    const err = await monid.run("apify", "/some/scraper", { maxItems: 50 }).catch((e) => e);
    expect(err.message).toContain("over your limit");
    expect(log.some((l) => l.path === "/v1/run")).toBe(false);
  });

  it("explains wallet and key errors in plain words", async () => {
    const { fetch } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: tweetPrice } }),
      "POST /v1/run": () => ({ status: 402, json: { code: 402, message: "Insufficient balance" } }),
    });
    const err = await createMonid({ apiKey: "k", fetch }).run("apify", "/apidojo/tweet-scraper", {}).catch((e) => e);
    expect(err.status).toBe(402);
    expect(err.message).toContain("Top it up");
    const noKey = await createMonid({ apiKey: "", fetch }).discover("x").catch((e) => e);
    expect(noKey.message).toContain("needs an API key");
  });

  it("discover maps results and caps the limit", async () => {
    const { fetch, log } = fakeMonid({
      "POST /v1/discover": () => ({
        status: 200,
        json: { results: [{ provider: "apify", providerName: "Apify", endpoint: "/apidojo/tweet-scraper", description: "X posts", price: tweetPrice }], count: 1 },
      }),
    });
    const r = await createMonid({ apiKey: "k", fetch }).discover("tweets", 99);
    expect(log[0].body).toEqual({ query: "tweets", limit: 20 });
    expect(r.results[0]).toEqual({ provider: "apify", providerName: "Apify", endpoint: "/apidojo/tweet-scraper", description: "X posts", price: 0.003, priceType: "PER_CALL" });
  });

  it("estimates per-result prices from maxItems", () => {
    expect(estimateCost({ type: "PER_CALL", amount: 0.003, currency: "USD" }, {})).toBe(0.003);
    expect(estimateCost({ type: "PER_RESULT", amount: 0.001, flatFee: 0.002, currency: "USD" }, { maxItems: 10 })).toBeCloseTo(0.012);
    expect(estimateCost({ type: "PER_RESULT", amount: 0.003, currency: "USD" }, { keywords: "AI", maxResults: 5 })).toBeCloseTo(0.015);
    // A per-result price with no result limit has no knowable cost.
    expect(estimateCost({ type: "PER_RESULT", amount: 0.003, currency: "USD" }, { searchStringsArray: ["cafes"] })).toBeNull();
  });

  it("prices by the largest result limit, and refuses limits it can't trust", () => {
    const per = { type: "PER_RESULT" as const, amount: 0.001, currency: "USD" };
    // Two limits: the provider might honour the bigger one, so that is what is priced.
    expect(estimateCost(per, { maxItems: 1, limit: 1000 })).toBeCloseTo(1);
    // A limit written as text, a negative or Infinity could mean anything: unknown cost, never run.
    expect(estimateCost(per, { maxItems: "1000" })).toBeNull();
    expect(estimateCost(per, { maxItems: 10, limit: -1 })).toBeNull();
    expect(estimateCost(per, { maxResults: Infinity })).toBeNull();
  });

  it("never runs a per-result endpoint without a result limit (Monid has no cap of its own)", async () => {
    const { fetch, log } = fakeMonid({
      "POST /v1/inspect": () => ({ status: 200, json: { price: { type: "PER_RESULT", amount: 0.003, currency: "USD" } } }),
    });
    const monid = createMonid({ apiKey: "k", fetch });
    await expect(monid.tools.monid_run({ provider: "apify", endpoint: "/damilo/google-maps-scraper", input: { searchStringsArray: ["cafes in Lisbon"] } })).rejects.toThrow(
      "priced per result and the request sets no result limit",
    );
    expect(log.map((l) => l.path)).toEqual(["/v1/inspect"]);
  });
});
