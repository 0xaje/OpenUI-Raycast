import { getPreferenceValues, LocalStorage } from "@raycast/api";
import {
  createMonid, GATEWAY_FREE_MODEL, MONID_TOOL_SPECS, NEBIUS_DEFAULT_MODEL, nebius, openUIGateway, raycastAI,
  type ChatMessage, type StreamSource,
} from "openui-raycast";

export interface Prefs {
  source?: "gateway" | "raycast" | "nebius";
  thesysApiKey?: string;
  gatewayModel?: string;
  nebiusApiKey?: string;
  nebiusModel?: string;
  monidApiKey?: string;
  monidMaxCost?: string;
}

export const prefs = () => getPreferenceValues<Prefs>();

export interface SourceInfo {
  source: StreamSource;
  label: string;
  model: string;
}

/** The model source the user picked in preferences. Keys come from Raycast's password preferences. */
export function sourceFromPrefs(p: Prefs = prefs()): SourceInfo {
  switch (p.source) {
    case "raycast":
      return { source: raycastAI(), label: "Raycast AI", model: "Raycast default" };
    case "nebius": {
      const model = p.nebiusModel?.trim() || NEBIUS_DEFAULT_MODEL;
      return { source: nebius({ apiKey: p.nebiusApiKey ?? "", model }), label: "Nebius Token Factory", model };
    }
    default: {
      // OpenUI Gateway, the default: OpenUI's own service, free model, works without Raycast Pro.
      const model = p.gatewayModel?.trim() || GATEWAY_FREE_MODEL;
      return { source: openUIGateway({ apiKey: p.thesysApiKey ?? "", model }), label: "OpenUI Gateway", model };
    }
  }
}

/**
 * The per-call limit the user typed, in USD. Empty means the default ($0.05). "$0.01" and "0,01" are read as
 * 0.01. Zero, a negative or anything unreadable means no paid calls at all: a limit is never raised by mistake.
 */
export function parseMonidLimit(raw: string | undefined): number {
  const text = (raw ?? "").trim();
  if (!text) return 0.05;
  const n = Number(text.replace(/^\$/, "").replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Monid live-data tools, when the user added a key. The cost of every run is added up for Inspect Answer. */
export function monidFromPrefs(p: Prefs = prefs(), onCost?: (usd: number) => void) {
  if (!p.monidApiKey) return null;
  const monid = createMonid({
    apiKey: p.monidApiKey,
    maxCostUsd: parseMonidLimit(p.monidMaxCost),
    onCost: (run) => run.costUsd != null && onCost?.(run.costUsd),
  });
  return { tools: monid.tools, specs: MONID_TOOL_SPECS };
}

/** Monid's error for screens that ask for live data before a Monid key was added. */
export const NO_MONID_KEY = "Live data needs a Monid API key. Add it in the extension preferences, then press Try Again.";

/**
 * Stand-in tools for when there is no Monid key: a Query that asks for live data fails with a
 * message that says why, instead of quietly showing an empty screen. Their specs are never sent to
 * the model, so it only meets them in a replayed sample or an earlier answer.
 */
export const missingMonidTools: Record<string, () => Promise<never>> = Object.fromEntries(
  MONID_TOOL_SPECS.map((s) => [s.name, () => Promise.reject(new Error(NO_MONID_KEY))]),
);

// ─── The last answer, for Inspect Answer ───

export interface SavedAnswer {
  question: string;
  /** The conversation that produced it (older saves may not have it). */
  messages?: ChatMessage[];
  /** Written for the general components (Browse Examples) rather than the Raycast ones. */
  standard?: boolean;
  sourceLabel: string;
  model: string;
  response: string;
  firstChunkMs?: number;
  totalMs?: number;
  rule: string;
  unsupported: string[];
  errors: { code: string; message: string; statementId?: string }[];
  /** Live data that failed to load. */
  queryErrors?: { message: string; toolName?: string; statementId?: string }[];
  /** Edit mode: the patch the model wrote (response is the merged program). */
  patch?: string | null;
  /** What the user typed or picked, restored when the answer is opened again. Never passwords. */
  state?: Record<string, unknown>;
  monidCostUsd: number;
  monidCalls: number;
  at: string;
}

const KEY = "last-answer";
const saved = new Set<(a: SavedAnswer) => void>();
/** Hear about every saved answer, so a screen already open (Ask with UI's Last Answer) stays current. */
export function onAnswerSaved(listener: (a: SavedAnswer) => void): () => void {
  saved.add(listener);
  return () => void saved.delete(listener);
}
export async function saveAnswer(a: SavedAnswer) {
  await LocalStorage.setItem(KEY, JSON.stringify(a));
  for (const l of saved) l(a);
}
export async function loadAnswer(): Promise<SavedAnswer | null> {
  const raw = await LocalStorage.getItem<string>(KEY);
  try {
    return raw ? (JSON.parse(raw) as SavedAnswer) : null;
  } catch {
    return null;
  }
}
