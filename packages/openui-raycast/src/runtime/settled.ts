/**
 * The part of a streaming answer that is safe to show.
 *
 * lang-core evaluates whatever text has arrived, including an expression cut off mid-way. `m[1][0]` arriving
 * as `m[` evaluates to two empty values for a moment, and `o.` to three, so rows built from it appear, vanish
 * and come back (measured in test/streaming-quality.test.tsx). While streaming, a cut-off operator, bracket,
 * dot or comma at the very end is held back until the next characters arrive. Text inside a string is never
 * held back, so words still appear as they are written. The finished answer is always used whole.
 */
const DANGLING = /[\s[.(,{:+\-*/%<>=!&|?]+$/;

export function settledPrefix(text: string): string {
  let quote: string | null = null;
  let comment = false;
  let lineStart = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (comment) {
      if (c === "\n") (comment = false), (lineStart = true);
      continue;
    }
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "/" && text[i + 1] === "/") comment = true;
    else if (c === "#" && lineStart) comment = true;
    if (c === "\n") lineStart = true;
    else if (c !== " " && c !== "\t") lineStart = false;
  }
  // Inside a string or a comment, nothing is cut off: show it as it is.
  if (quote || comment) return text;
  return text.replace(DANGLING, "");
}
