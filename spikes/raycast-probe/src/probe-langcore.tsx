// Probe 5: does @openuidev/lang-core's streaming parser run inside Raycast's Node runtime,
// and does a List driven by its partial results stream smoothly?
// The program is fed ~3 characters every 15 ms; renders are throttled to 10/s.
// Keys are lang-core statement ids, so rows should never jump.
import { createLibrary, createStreamingParser, defineComponent, type ElementNode, type ParseResult } from "@openuidev/lang-core";
import { Action, ActionPanel, Detail, Icon, List } from "@raycast/api";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

const RItem = defineComponent({
  name: "RItem",
  description: "One row.",
  props: z.object({ title: z.string(), subtitle: z.string().optional(), tag: z.string().optional() }),
  component: null,
});
const RSection = defineComponent({
  name: "RSection",
  description: "A titled group of rows.",
  props: z.object({ title: z.string(), items: z.array(RItem.ref) }),
  component: null,
});
const RList = defineComponent({
  name: "RList",
  description: "A searchable list screen.",
  props: z.object({ title: z.string(), sections: z.array(RSection.ref) }),
  component: null,
});
const library = createLibrary({ components: [RItem, RSection, RList], root: "RList" });

const PROGRAM = `root = RList("Laptops under €1,500", [value, power])
value = RSection("Best value", [a, b])
power = RSection("Most power", [c, d, e])
a = RItem("Aster 14", "Ryzen 7 · 16 GB · 1.3 kg", "€1,099")
b = RItem("Kestrel Air", "Core Ultra 5 · 16 GB · 1.2 kg", "€1,249")
c = RItem("Vanta Pro 16", "Core Ultra 9 · 32 GB · RTX", "€1,499")
d = RItem("Northwind 15", "Ryzen 9 · 32 GB · 2.0 kg", "€1,449")
e = RItem("Halcyon X", "Core Ultra 7 · 24 GB · OLED", "€1,399")
`;

const CHUNK = 3;
const CHUNK_MS = 15;
const RENDER_MS = 100;

const isEl = (v: unknown): v is ElementNode => !!v && typeof v === "object" && (v as ElementNode).type === "element";

export default function Command() {
  const parser = useMemo(() => createStreamingParser(library.toJSONSchema(), "RList"), []);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [fed, setFed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<ParseResult | null>(null);
  const renders = useRef(0);
  renders.current++;

  useEffect(() => {
    let pos = 0;
    const feed = setInterval(() => {
      try {
        const next = PROGRAM.slice(pos, pos + CHUNK);
        pos += CHUNK;
        latest.current = parser.push(next, pos >= PROGRAM.length);
        if (pos >= PROGRAM.length) clearInterval(feed);
      } catch (e) {
        setError(e instanceof Error ? `${e.message}\n\n${e.stack}` : String(e));
        clearInterval(feed);
      }
    }, CHUNK_MS);
    const paint = setInterval(() => {
      if (latest.current) {
        setResult(latest.current);
        setFed(Math.min(pos, PROGRAM.length));
      }
      if (pos >= PROGRAM.length) {
        setResult(latest.current);
        setFed(PROGRAM.length);
        clearInterval(paint);
      }
    }, RENDER_MS);
    return () => {
      clearInterval(feed);
      clearInterval(paint);
    };
  }, [parser]);

  if (error) return <Detail markdown={"# lang-core failed\n\n```\n" + error + "\n```"} />;

  const root = result?.root;
  const sections = root && Array.isArray(root.props.sections) ? root.props.sections.filter(isEl) : [];
  const incomplete = !result || result.meta.incomplete || fed < PROGRAM.length;

  return (
    <List
      isLoading={incomplete}
      navigationTitle={`${typeof root?.props.title === "string" ? root.props.title : "…"} · ${fed}/${PROGRAM.length} chars · renders ${renders.current}`}
      isShowingDetail
    >
      {sections.map((s) => (
        <List.Section key={s.statementId ?? s.componentId} title={String(s.props.title ?? "")}>
          {(Array.isArray(s.props.items) ? s.props.items.filter(isEl) : []).map((it) => (
            <List.Item
              key={it.statementId ?? it.componentId}
              id={it.statementId ?? it.componentId}
              title={String(it.props.title ?? "")}
              subtitle={typeof it.props.subtitle === "string" ? it.props.subtitle : undefined}
              icon={it.partial ? Icon.CircleProgress : Icon.Monitor}
              accessories={typeof it.props.tag === "string" ? [{ tag: it.props.tag }] : []}
              detail={
                <List.Item.Detail
                  markdown={"```\n" + JSON.stringify({ statementId: it.statementId, partial: it.partial, props: it.props }, null, 2) + "\n```"}
                  metadata={
                    <List.Item.Detail.Metadata>
                      <List.Item.Detail.Metadata.Label title="statements" text={String(result?.meta.statementCount ?? 0)} />
                      <List.Item.Detail.Metadata.Label title="unresolved" text={result?.meta.unresolved.join(", ") || "none"} />
                      <List.Item.Detail.Metadata.Label title="errors" text={String(result?.meta.errors.length ?? 0)} />
                    </List.Item.Detail.Metadata>
                  }
                />
              }
              actions={
                <ActionPanel>
                  <Action.CopyToClipboard title="Copy Program Source" content={PROGRAM} />
                </ActionPanel>
              }
            />
          ))}
        </List.Section>
      ))}
    </List>
  );
}
