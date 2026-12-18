// Probe 4: does AI.ask stream on this account and platform? Measures time to the first chunk,
// chunk count and total time, and reports access errors honestly.
import { AI, Detail, environment } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

const PROMPT =
  "Write a short OpenUI Lang-like outline of three laptops under 1500 euros, one per line, as: name | price | one-line verdict. No intro.";

export default function Command() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("starting");
  const stats = useRef({ start: 0, first: 0, chunks: 0 });

  useEffect(() => {
    let cancelled = false;
    if (!environment.canAccess(AI)) {
      setStatus("NO ACCESS: environment.canAccess(AI) is false (Raycast Pro / AI access needed)");
      return;
    }
    stats.current.start = Date.now();
    setStatus("streaming");
    const answer = AI.ask(PROMPT, { creativity: "low" });
    answer.on("data", (chunk) => {
      if (cancelled) return;
      if (!stats.current.first) stats.current.first = Date.now();
      stats.current.chunks++;
      setText((t) => t + chunk);
    });
    answer
      .then(() => {
        if (!cancelled) setStatus("done");
      })
      .catch((e: unknown) => {
        if (!cancelled) setStatus(`ERROR: ${e instanceof Error ? e.message : String(e)}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const s = stats.current;
  const ttfb = s.first ? `${s.first - s.start} ms` : "–";
  const total = status === "done" ? `${Date.now() - s.start} ms` : "–";

  return (
    <Detail
      isLoading={status === "streaming" || status === "starting"}
      markdown={`**Status:** ${status}\n\n---\n\n${text || "_waiting for the first chunk…_"}`}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="canAccess(AI)" text={String(environment.canAccess(AI))} />
          <Detail.Metadata.Label title="Time to first chunk" text={ttfb} />
          <Detail.Metadata.Label title="Chunks" text={String(s.chunks)} />
          <Detail.Metadata.Label title="Total time" text={total} />
          <Detail.Metadata.Label title="Platform" text={process.platform} />
        </Detail.Metadata>
      }
    />
  );
}
