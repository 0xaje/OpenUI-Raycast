import { Color, Icon, type Image } from "@raycast/api";

const ICONS = Icon as unknown as Record<string, Image.ImageLike>;

/**
 * A model-written icon name as a Raycast icon: a Raycast Icon name ("Star", "star", "arrow-up"),
 * an emoji, or nothing. Unknown words never reach Raycast as broken image paths.
 */
export function icon(name: string | undefined): Image.ImageLike | undefined {
  if (!name) return undefined;
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  if (ICONS[trimmed]) return ICONS[trimmed];
  const pascal = trimmed
    .replace(/[-_\s]+(.)/g, (_, c: string) => c.toUpperCase())
    .replace(/^./, (c) => c.toUpperCase());
  if (ICONS[pascal]) return ICONS[pascal];
  // An emoji or other non-word symbol is shown as is (Raycast draws text icons).
  if (!/^[\w\s-]+$/.test(trimmed) && [...trimmed].length <= 4) return trimmed;
  return undefined;
}

const COLORS: Record<string, Color> = {
  red: Color.Red,
  orange: Color.Orange,
  yellow: Color.Yellow,
  green: Color.Green,
  blue: Color.Blue,
  purple: Color.Purple,
  magenta: Color.Magenta,
  gray: Color.SecondaryText,
  grey: Color.SecondaryText,
};

export function color(name: string | undefined): Color.ColorLike | undefined {
  if (!name) return undefined;
  const c = COLORS[name.toLowerCase()];
  if (c) return c;
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(name) ? name : undefined;
}
