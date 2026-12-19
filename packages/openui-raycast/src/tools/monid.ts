/**
 * Monid as OpenUI tools: live data for Query() and Mutation() (docs.monid.ai, read 2026-12-18).
 *
 *   POST /v1/discover   { query, limit }            → { results: [{ provider, endpoint, description, price }] }
 *   POST /v1/inspect    { provider, endpoint }      → { inputSchema, price: { type, amount, flatFee } }
 *   POST /v1/run        { provider, endpoint, input } → 200 COMPLETED, or 202 RUNNING + runId
 *   GET  /v1/runs/:id                                → poll until COMPLETED or FAILED
 *
 * Monid charges the user's wallet per call and has no server-side spending cap, so every run is
 * priced with /v1/inspect first and refused above the user's per-call limit (default $0.05).
 * Tools only run after the answer has finished streaming (lang-core's query rules), and mutations
 * only when the user presses a button.
 */
import type { ToolSpec } from "@openuidev/lang-core";

export const MONID_URL = "https://api.monid.ai";

export interface MonidOptions {
  apiKey: string;
  /** Largest estimated cost of one run, in USD. Default 0.05. */
  maxCostUsd?: number;
  fetch?: typeof fetch;
  /** Poll interval for async runs (ms). Default 2000. */
  pollMs?: number;
  /** Give up on an async run after this long (ms). Default 120000. */
  timeoutMs?: number;
  /** Called after every completed run with its charged cost (USD), for the UI. */
  onCost?: (run: { provider: string; endpoint: string; costUsd: number | null }) => void;
}

export interface MonidPrice {
  type: "PER_CALL" | "PER_RESULT";
  amount: number;
  flatFee?: number | null;
  currency: string;
}

/** One endpoint found by discover(). */
export interface MonidEndpoint {
  provider: string;
  providerName: string | null;
  endpoint: string;
  description: string;
  price: number | null;
  priceType: string | null;
}

/** What Monid says about an endpoint before it runs: its input schema and its price. */
export interface MonidInspection {
  inputSchema?: unknown;
  price?: MonidPrice;
  [field: string]: unknown;
}

/** The result of one run. */
export interface MonidRunResult {
  ok: boolean;
  httpStatus: number | null;
  output: unknown;
  resultCount: number | null;
  costUsd: number | null;
  error: string | null;
}

export class MonidError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "MonidError";
  }
}

const HINTS: Record<number, string> = {
  401: "The Monid API key is missing or wrong. Check the extension preferences.",
  402: "The Monid wallet has no balance left. Top it up at app.monid.ai.",
  403: "This Monid key isn't linked to a workspace.",
  408: "Monid timed out running the endpoint.",
};

/** Input fields that cap how many results a run returns (from Monid's documented examples). */
const RESULT_LIMITS = ["maxItems", "maxResults", "limit"] as const;

/**
 * The most a run can cost, in USD, or null when it can't be known: a per-result price with no
 * result limit in the input. Monid has no spending cap of its own, so an unknown cost is never run.
 */
export function estimateCost(price: MonidPrice, input: Record<string, unknown>): number | null {
  if (price.type === "PER_CALL") return (price.flatFee ?? 0) + price.amount;
  // Price by the largest limit given: the provider may honour any of them. A limit that isn't a plain positive
  // number (a string, a negative, Infinity) can't be trusted, so the cost is unknown.
  const given = RESULT_LIMITS.filter((k) => input[k] !== undefined).map((k) => input[k]);
  if (!given.length || !given.every((v) => typeof v === "number" && Number.isFinite(v) && v > 0)) return null;
  return (price.flatFee ?? 0) + price.amount * Math.max(...(given as number[]));
}

export function createMonid(options: MonidOptions) {
  const doFetch = options.fetch ?? fetch;
  const cap = options.maxCostUsd ?? 0.05;
  const prices = new Map<string, MonidPrice>();

  async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; json: T }> {
    if (!options.apiKey) throw new MonidError("Monid needs an API key. Add it in the extension preferences.", 401);
    const res = await doFetch(`${MONID_URL}${path}`, {
      method,
      headers: { authorization: `Bearer ${options.apiKey}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = json?.message ?? (text.slice(0, 200) || res.statusText);
      throw new MonidError([`Monid answered ${res.status}: ${message}.`, HINTS[res.status]].filter(Boolean).join(" "), res.status);
    }
    return { status: res.status, json: json as T };
  }

  async function discover(query: string, limit = 5): Promise<{ count: number; results: MonidEndpoint[] }> {
    const { json } = await call<{ results: any[]; count: number }>("POST", "/v1/discover", { query, limit: Math.min(20, Math.max(1, limit)) });
    return {
      count: json?.count ?? 0,
      results: (json?.results ?? []).map((r) => ({
        provider: String(r?.provider ?? ""),
        providerName: r?.providerName != null ? String(r.providerName) : null,
        endpoint: String(r?.endpoint ?? ""),
        description: String(r?.description ?? ""),
        price: typeof r?.price?.amount === "number" ? r.price.amount : null,
        priceType: r?.price?.type != null ? String(r.price.type) : null,
      })),
    };
  }

  async function inspect(provider: string, endpoint: string): Promise<MonidInspection> {
    const { json } = await call<MonidInspection | null>("POST", "/v1/inspect", { provider, endpoint });
    if (json?.price) prices.set(`${provider}:${endpoint}`, json.price);
    return json ?? {};
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function run(provider: string, endpoint: string, input: Record<string, unknown>): Promise<MonidRunResult> {
    const key = `${provider}:${endpoint}`;
    if (!prices.has(key)) await inspect(provider, endpoint);
    const price = prices.get(key);
    if (!price) throw new MonidError(`Monid didn't give a price for ${key}, so it wasn't run.`);
    const estimate = estimateCost(price, input);
    if (estimate === null) {
      throw new MonidError(
        `${key} is priced per result and the request sets no result limit (${RESULT_LIMITS.join(", ")}), so its cost can't be known and it wasn't run.`,
        400,
      );
    }
    if (estimate > cap) {
      throw new MonidError(`${key} would cost about $${estimate.toFixed(4)}, over your limit of $${cap.toFixed(cap > 0 && cap < 0.01 ? 4 : 2)} a call. Raise the limit in the extension preferences to allow it.`, 400);
    }
    let { status, json } = await call<any>("POST", "/v1/run", { provider, endpoint, input });
    if (status === 202 || json?.status === "RUNNING" || json?.status === "READY") {
      const started = Date.now();
      const timeout = options.timeoutMs ?? 120_000;
      while (json?.status !== "COMPLETED" && json?.status !== "FAILED") {
        if (Date.now() - started > timeout) throw new MonidError(`${key} is still running after ${Math.round(timeout / 1000)} s.`, 408);
        await sleep(options.pollMs ?? 2000);
        ({ json } = await call<any>("GET", `/v1/runs/${encodeURIComponent(json.runId)}`));
      }
    }
    if (json?.status === "FAILED") throw new MonidError(`Monid couldn't run ${key}.`);
    const costUsd =
      json?.cost?.value ?? (json?.billing?.actualCost?.value != null ? json.billing.actualCost.value / 1_000_000 : null);
    options.onCost?.({ provider, endpoint, costUsd });
    const status_ = json?.providerResponse?.httpStatus;
    const httpStatus = typeof status_ === "number" ? status_ : null;
    const message = json?.providerResponse?.error?.message;
    return {
      ok: httpStatus == null || (httpStatus >= 200 && httpStatus < 300),
      httpStatus,
      output: json?.output ?? null,
      resultCount: typeof json?.resultCount === "number" ? json.resultCount : null,
      costUsd: typeof costUsd === "number" ? costUsd : null,
      error: message != null ? String(message) : null,
    };
  }

  const asItems = (output: unknown): unknown[] =>
    Array.isArray(output) ? output : output && typeof output === "object" && Array.isArray((output as any).items) ? (output as any).items : [];

  /** The tools a Query or Mutation can call, keyed by name (lang-core's ToolProvider shape). */
  const tools: Record<string, (args: Record<string, unknown>) => Promise<unknown>> = {
    monid_discover: async (a) => discover(String(a.query ?? ""), Number(a.limit ?? 5)),
    monid_run: async (a) =>
      run(String(a.provider ?? ""), String(a.endpoint ?? ""), (a.input && typeof a.input === "object" ? a.input : {}) as Record<string, unknown>),
    search_x_posts: async (a) => {
      const r = await run("apify", "/apidojo/tweet-scraper", {
        searchTerms: [String(a.query ?? "")],
        maxItems: Math.min(20, Math.max(1, Number(a.maxItems ?? 10))),
      });
      // A provider failure is a failed query (shown as such), never an empty list of posts.
      if (!r.ok) throw new MonidError(`X search failed${r.httpStatus ? ` (the scraper answered ${r.httpStatus})` : ""}${r.error ? `: ${r.error}` : "."}`, r.httpStatus ?? 502);
      return { ...r, items: asItems(r.output).map(tweet) };
    },
  };

  return { discover, inspect, run, tools };
}

/** The fields of an X post the model needs, whatever extra the scraper returns. */
function tweet(t: any) {
  return {
    text: String(t?.text ?? t?.fullText ?? ""),
    author: String(t?.author?.userName ?? t?.author?.name ?? t?.user?.screen_name ?? ""),
    url: typeof t?.url === "string" ? t.url : typeof t?.twitterUrl === "string" ? t.twitterUrl : "",
    likes: Number(t?.likeCount ?? t?.favorite_count ?? 0),
    reposts: Number(t?.retweetCount ?? t?.retweet_count ?? 0),
    createdAt: String(t?.createdAt ?? t?.created_at ?? ""),
  };
}

/** How the tools are described to the model (lang-core prints these in the prompt). */
export const MONID_TOOL_SPECS: ToolSpec[] = [
  {
    name: "search_x_posts",
    description: "Live: recent posts on X (Twitter) for a search. Returns { items: [{ text, author, url, likes, reposts, createdAt }], costUsd }. Paid per call from the user's Monid wallet; priced first and refused above their limit.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" }, maxItems: { type: "number", description: "1 to 20, default 10" } },
      required: ["query"],
    },
    outputSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: { text: { type: "string" }, author: { type: "string" }, url: { type: "string" }, likes: { type: "number" }, reposts: { type: "number" }, createdAt: { type: "string" } },
          },
        },
        costUsd: { type: "number" },
      },
    },
  },
  {
    name: "monid_discover",
    description: "Find live-data endpoints on Monid for a need, e.g. 'google maps reviews'. Returns { results: [{ provider, endpoint, description, price }] }.",
    inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] },
    outputSchema: {
      type: "object",
      properties: {
        count: { type: "number" },
        results: {
          type: "array",
          items: { type: "object", properties: { provider: { type: "string" }, providerName: { type: "string" }, endpoint: { type: "string" }, description: { type: "string" }, price: { type: "number" }, priceType: { type: "string" } } },
        },
      },
    },
  },
  {
    name: "monid_run",
    description: "Run a Monid endpoint found with monid_discover. Returns { ok, output, resultCount, costUsd, error }. Refused above the user's cost limit. For endpoints priced per result, always set a result limit in input (maxItems, maxResults or limit), or the run is refused.",
    inputSchema: {
      type: "object",
      properties: { provider: { type: "string" }, endpoint: { type: "string" }, input: { type: "object" } },
      required: ["provider", "endpoint", "input"],
    },
    outputSchema: {
      type: "object",
      properties: { ok: { type: "boolean" }, httpStatus: { type: "number" }, output: {}, resultCount: { type: "number" }, costUsd: { type: "number" }, error: { type: "string" } },
    },
  },
];
