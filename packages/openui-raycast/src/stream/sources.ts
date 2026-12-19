/**
 * Where answers come from. A source turns a request into a stream of text chunks.
 *
 * Keys are passed in by the host (Raycast password preferences); they are only ever sent to the
 * provider's own endpoint, never logged and never included in error messages.
 */
import { AI, environment } from "@raycast/api";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface StreamRequest {
  /** The full local system prompt (library signatures, rules, examples). */
  system: string;
  /** OpenUI Cloud's managed config block (generateSystemPrompt({ cloud: true })), for the Gateway. */
  cloudSystem?: string;
  messages: ChatMessage[];
  signal: AbortSignal;
}

export type StreamSource = (request: StreamRequest) => AsyncIterable<string>;

export class SourceError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "SourceError";
  }
}

// ─── OpenAI-compatible chat completions (Gateway, Nebius, anything else) ───

export interface OpenAICompatibleOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Use the Cloud config block as the system message (OpenUI Gateway). */
  cloud?: boolean;
  temperature?: number;
  fetch?: typeof fetch;
  /** Provider name for error messages. */
  name?: string;
}

/** Parse a text/event-stream body into `data:` payloads. */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, "");
        buffer = buffer.slice(nl + 1);
        if (line.startsWith("data:")) yield line.slice(5).trimStart();
      }
    }
    buffer += decoder.decode();
    const last = buffer.replace(/\r$/, "");
    if (last.startsWith("data:")) yield last.slice(5).trimStart();
  } finally {
    reader.releaseLock();
  }
}

function describeError(name: string, status: number, body: string): string {
  let detail = "";
  try {
    const j = JSON.parse(body);
    detail = j?.error?.message ?? j?.message ?? "";
  } catch {
    detail = body.slice(0, 200);
  }
  // A 403 or a 5xx is often the provider's problem (its billing, quota or servers), not the user's key, so the
  // hint says so instead of sending people to re-check a key that works.
  const upstream = /billing|credit|quota|payment|balance|provider/i.test(detail);
  const hint =
    status === 401
      ? "Check the API key in the extension preferences."
      : status === 403 && upstream
        ? "The model's provider refused the request on its side (billing or quota), so your key may be fine. Try another model or source."
        : status === 403
          ? "The key isn't allowed to use this model. Check the key, or try another model or source."
          : status === 429
            ? "Rate limit reached. Try again shortly or switch the model source."
            : status === 402
              ? "The account has no credit left."
              : status >= 500
                ? "The service failed on its side, so your key is likely fine. Try again shortly, or switch the model source."
                : "";
  return [`${name} answered ${status}.`, detail, hint].filter(Boolean).join(" ");
}

export function openAICompatible(options: OpenAICompatibleOptions): StreamSource {
  const name = options.name ?? "The model provider";
  return async function* (request) {
    if (!options.apiKey) throw new SourceError(`${name} needs an API key. Add it in the extension preferences.`, 401, "missing-key");
    const system = options.cloud && request.cloudSystem ? request.cloudSystem : request.system;
    const doFetch = options.fetch ?? fetch;
    const response = await doFetch(`${options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${options.apiKey}`, accept: "text/event-stream" },
      body: JSON.stringify({
        model: options.model,
        stream: true,
        ...(options.temperature != null ? { temperature: options.temperature } : {}),
        messages: [{ role: "system", content: system }, ...request.messages],
      }),
      signal: request.signal,
    });
    if (!response.ok || !response.body) {
      const body = await response.text().catch(() => "");
      throw new SourceError(describeError(name, response.status, body), response.status);
    }
    for await (const data of sseData(response.body)) {
      if (data === "[DONE]") return;
      let j: any;
      try {
        j = JSON.parse(data);
      } catch {
        continue;
      }
      if (j?.error) throw new SourceError(`${name}: ${j.error.message ?? "stream error"}`);
      const piece = j?.choices?.[0]?.delta?.content;
      if (typeof piece === "string" && piece) yield piece;
    }
  };
}

// ─── Named providers ───

/** The OpenUI Gateway: OpenAI-compatible, corrects output against your library while it streams. */
export const GATEWAY_URL = "https://api.thesys.dev/v1";
export const GATEWAY_FREE_MODEL = "google/gemini-4-hydrogen-free";
export function openUIGateway(options: { apiKey: string; model?: string; fetch?: typeof fetch }): StreamSource {
  return openAICompatible({ ...options, baseUrl: GATEWAY_URL, model: options.model || GATEWAY_FREE_MODEL, cloud: true, name: "OpenUI Gateway" });
}

/** Nebius Token Factory: OpenAI-compatible open models. */
export const NEBIUS_URL = "https://api.tokenfactory.nebius.com/v1";
export const NEBIUS_DEFAULT_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017";
export function nebius(options: { apiKey: string; model?: string; fetch?: typeof fetch }): StreamSource {
  return openAICompatible({ ...options, baseUrl: NEBIUS_URL, model: options.model || NEBIUS_DEFAULT_MODEL, temperature: 0.3, name: "Nebius" });
}

// ─── Raycast AI ───

/** Raycast AI (needs Raycast Pro or the AI add-on). Raycast AI takes one prompt, so roles are written out. */
export function raycastAI(options: { model?: AI.ModelSelector; creativity?: AI.Creativity } = {}): StreamSource {
  return async function* (request) {
    if (!environment.canAccess(AI))
      throw new SourceError(
        "Raycast AI needs Raycast Pro or the AI add-on. Pick OpenUI Gateway (it has a free model) or Nebius as the model source in the extension preferences.",
        403,
        "no-raycast-ai",
      );
    const convo = request.messages.map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`).join("\n\n");
    const prompt = `${request.system}\n\n${convo}\n\nAssistant (OpenUI Lang only):`;
    const queue: string[] = [];
    let wake: (() => void) | null = null;
    let finished = false;
    let failure: unknown = null;
    const answer = AI.ask(prompt, { model: options.model, creativity: options.creativity ?? "low", signal: request.signal });
    answer.on("data", (chunk) => {
      queue.push(chunk);
      wake?.();
    });
    answer.then(
      () => ((finished = true), wake?.()),
      (e) => ((failure = e), (finished = true), wake?.()),
    );
    for (;;) {
      while (queue.length) yield queue.shift()!;
      if (finished) break;
      await new Promise<void>((r) => (wake = r));
      wake = null;
    }
    while (queue.length) yield queue.shift()!;
    if (failure && !request.signal.aborted) throw new SourceError(`Raycast AI: ${String((failure as Error)?.message ?? failure)}`);
  };
}

// ─── Replay ───

/** Replay recorded text at a model-like pace (Browse Examples, demos, tests). */
export function replay(text: string, options: { chunkSize?: number; intervalMs?: number } = {}): StreamSource {
  const size = options.chunkSize ?? 6;
  const interval = options.intervalMs ?? 24;
  return async function* (request) {
    for (let i = 0; i < text.length; i += size) {
      if (request.signal.aborted) return;
      if (interval) await new Promise((r) => setTimeout(r, interval));
      yield text.slice(i, i + size);
    }
  };
}
