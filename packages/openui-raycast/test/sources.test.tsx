import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createParser } from "@openuidev/lang-core";
import { nebius, openUIGateway, replay, sseData, SourceError, GATEWAY_URL, GATEWAY_FREE_MODEL } from "../src/stream/sources";
import { followUpMessage, raycastPrompts, useOpenUIStream } from "../src/stream/useOpenUIStream";
import { RAYCAST_EXAMPLES } from "../src/library/prompt";
import { raycastLibrary } from "../src/library/raycast";

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(cleanup);

const enc = new TextEncoder();
/** A response body that arrives in the given byte chunks (split anywhere, like a real network). */
const body = (parts: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const p of parts) c.enqueue(enc.encode(p));
      c.close();
    },
  });
const sse = (pieces: string[]) => pieces.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join("") + "data: [DONE]\n\n";
const collect = async (it: AsyncIterable<string>) => {
  let s = "";
  for await (const c of it) s += c;
  return s;
};
const req = (over = {}) => ({ system: "SYSTEM", cloudSystem: "]]>openui:config\n{}", messages: [{ role: "user" as const, content: "hi" }], signal: new AbortController().signal, ...over });

describe("SSE parsing", () => {
  it("joins data lines split across network chunks, with CRLF", async () => {
    const text = 'data: {"a":1}\r\n\r\ndata: {"b":2}\n\n';
    const parts = [text.slice(0, 5), text.slice(5, 13), text.slice(13)];
    const out: string[] = [];
    for await (const d of sseData(body(parts))) out.push(d);
    expect(out).toEqual(['{"a":1}', '{"b":2}']);
  });
});

describe("OpenAI-compatible sources", () => {
  it("OpenUI Gateway: posts to the Gateway with the Cloud config block and the free model, and streams text", async () => {
    let sent: any = null;
    const fetch = (async (url: string, init: RequestInit) => {
      sent = { url, headers: init.headers, body: JSON.parse(String(init.body)) };
      const stream = sse(["root = ", 'List([])\n']);
      return new Response(body([stream.slice(0, 40), stream.slice(40)]), { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const text = await collect(openUIGateway({ apiKey: "test-key", fetch })(req()));
    expect(text).toBe("root = List([])\n");
    expect(sent.url).toBe(`${GATEWAY_URL}/chat/completions`);
    expect(sent.body.model).toBe(GATEWAY_FREE_MODEL);
    expect(sent.body.stream).toBe(true);
    expect(sent.body.messages[0]).toEqual({ role: "system", content: "]]>openui:config\n{}" });
    expect((sent.headers as Record<string, string>).authorization).toBe("Bearer test-key");
  });

  it("Nebius: uses the local system prompt, and errors explain the fix without echoing the key", async () => {
    const fetch = (async () => new Response(JSON.stringify({ error: { message: "invalid api key" } }), { status: 401 })) as unknown as typeof globalThis.fetch;
    const err = await collect(nebius({ apiKey: "secret-123", fetch })(req())).catch((e) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect(err.status).toBe(401);
    expect(err.message).toContain("Check the API key");
    expect(err.message).not.toContain("secret-123");
  });

  it("a provider's own failure is not blamed on the user's key", async () => {
    const reply = (status: number, message: string) =>
      (async () => new Response(JSON.stringify({ error: { message } }), { status })) as unknown as typeof globalThis.fetch;
    const billing = await collect(openUIGateway({ apiKey: "k", fetch: reply(403, "Provider billing account is not active") })(req())).catch((e) => e);
    expect(billing.status).toBe(403);
    expect(billing.message).toContain("your key may be fine");
    expect(billing.message).not.toContain("Check the API key");
    const server = await collect(openUIGateway({ apiKey: "k", fetch: reply(500, "Internal server error") })(req())).catch((e) => e);
    expect(server.message).toContain("your key is likely fine");
    const refused = await collect(nebius({ apiKey: "k", fetch: reply(403, "Model not allowed") })(req())).catch((e) => e);
    expect(refused.message).toContain("Check the key, or try another model");
  });

  it("refuses to call a provider without a key", async () => {
    let called = false;
    const fetch = (async () => ((called = true), new Response(""))) as unknown as typeof globalThis.fetch;
    const err = await collect(openUIGateway({ apiKey: "", fetch })(req())).catch((e) => e);
    expect(err.message).toContain("needs an API key");
    expect(called).toBe(false);
  });
});

describe("prompts", () => {
  it("builds the local prompt and a valid OpenUI Cloud config block for raycastLibrary", () => {
    const p = raycastPrompts();
    expect(p.system).toContain("List(children:");
    expect(p.cloudSystem.startsWith("]]>openui:config\n")).toBe(true);
    const config = JSON.parse(p.cloudSystem.slice("]]>openui:config\n".length).split("\n")[0]);
    expect(config.chatLibrary.root).toBe("List");
    expect(config.systemPromptOptions.examples.length).toBe(RAYCAST_EXAMPLES.length);
  });
});

describe("useOpenUIStream", () => {
  it("streams a replay at most every flush interval and ends with the full text", async () => {
    const text = RAYCAST_EXAMPLES[0];
    const renders: (string | null)[] = [];
    function Probe() {
      const s = useOpenUIStream({ source: replay(text, { chunkSize: 3, intervalMs: 0 }), messages: [{ role: "user", content: "laptops" }], flushMs: 20 });
      renders.push(s.isStreaming ? s.response : `DONE:${s.response}`);
      return null;
    }
    render(<Probe />);
    await act(async () => void (await new Promise((r) => setTimeout(r, 300))));
    expect(renders.at(-1)).toBe(`DONE:${text}`);
    // Far fewer renders than chunks: text is batched.
    expect(renders.length).toBeLessThan(Math.ceil(text.length / 3) / 2);
    const result = createParser(raycastLibrary.toJSONSchema(), "List").parse(text);
    expect(result.meta.errors).toEqual([]);
  });
});

describe("followUpMessage", () => {
  it("sends the message with the form's plain values and context", () => {
    const m = followUpMessage({
      type: "continue_conversation",
      humanFriendlyMessage: "Draft the invite",
      params: { context: { id: 7 } },
      formName: "meeting",
      formState: { meeting: { who: { value: "Dana", componentType: "TextField" } } },
    } as never);
    expect(m).toContain("Draft the invite");
    expect(m).toContain('"who": "Dana"');
    expect(m).toContain('"id": 7');
    expect(m).not.toContain("componentType");
  });
});

describe("tools in prompts", () => {
  it("puts Monid tools in the local prompt and in the Cloud block's instructions", async () => {
    const { MONID_TOOL_SPECS } = await import("../src/tools/monid");
    const p = raycastPrompts(MONID_TOOL_SPECS);
    expect(p.system).toContain("search_x_posts");
    const [, ...rest] = p.cloudSystem.split("\n");
    expect(rest.join("\n")).toContain("search_x_posts");
    expect(rest.join("\n")).toContain('Query("search_x_posts"');
  });
});
