/**
 * raycastLibrary: OpenUI components shaped like Raycast itself, the model's default.
 *
 * Every component maps one to one onto a Raycast primitive (see src/lower/raycast.ts), so the
 * model writes screens Raycast can draw exactly. Positional order = key order of each schema.
 */
import { action, createLibrary, defineAction, defineComponent, type PromptOptions } from "@openuidev/lang-core";
import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod";
import { RAYCAST_PREAMBLE, RAYCAST_RULES, RAYCAST_EXAMPLES, RAYCAST_TOOL_EXAMPLES } from "./prompt";

const def = <T extends z.ZodObject>(name: string, description: string, props: T) =>
  defineComponent({ name, description, props, component: null });

export const TAG_COLORS = ["red", "orange", "yellow", "green", "blue", "purple", "magenta", "gray"] as const;
const tagColor = z.enum(TAG_COLORS);

// ─── Accessories and small pieces ───

export const Tag = def("Tag", "A small colored label: a status, a price, a category.", z.object({
  text: z.string(),
  color: tagColor.optional(),
}));

export const Note = def("Note", "Muted text shown on the right of a row, optionally with an icon.", z.object({
  text: z.string(),
  icon: z.string().optional().describe("Raycast icon name such as Star, Clock, Globe, or an emoji"),
}));

export const Button = def(
  "Button",
  "An action in the action panel (⌘K). The first one is the primary action (↵).",
  z.object({
    title: z.string().describe("Title Case, e.g. Open in Browser"),
    action: action().optional(),
    icon: z.string().optional(),
    style: z.enum(["default", "destructive"]).optional(),
  }),
);

export const Option = def("Option", "One choice in a Dropdown or TagPicker.", z.object({
  value: z.string(),
  title: z.string(),
  icon: z.string().optional(),
}));

export const Empty = def("Empty", "What to show when a List or Grid has nothing to show.", z.object({
  title: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
}));

// ─── Detail content blocks ───

export const Markdown = def("Markdown", "Free markdown: paragraphs, lists, links, code.", z.object({
  text: z.string(),
}));
export const Heading = def("Heading", "A section heading inside a Detail.", z.object({
  text: z.string(),
  level: z.number().optional().describe("1 to 3, default 2"),
}));
export const Callout = def("Callout", "A highlighted note: a tip, a warning or a key takeaway.", z.object({
  text: z.string(),
  tone: z.enum(["info", "success", "warning", "danger"]).optional(),
}));
export const Stat = def("Stat", "A key number with a label and an optional change.", z.object({
  label: z.string(),
  value: z.union([z.string(), z.number()]),
  change: z.string().optional().describe("e.g. +12% or -3"),
}));
export const Table = def("Table", "A table of rows. Keep it to 6 columns or fewer.", z.object({
  columns: z.array(z.string()),
  rows: z.array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]))),
}));
export const BarChart = def("BarChart", "A bar chart of labelled values, drawn as an image.", z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
  title: z.string().optional(),
  unit: z.string().optional(),
}));
export const LineChart = def("LineChart", "A line chart of one series over labelled points.", z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
  title: z.string().optional(),
  unit: z.string().optional(),
}));
export const Image = def("Image", "An image from an https URL.", z.object({
  url: z.string(),
  alt: z.string().optional(),
}));
export const Code = def("Code", "A code block.", z.object({
  code: z.string(),
  language: z.string().optional(),
}));

// ─── Metadata (right-hand panel of a Detail) ───

export const Label = def("Label", "A title and value in the metadata panel.", z.object({
  title: z.string(),
  text: z.union([z.string(), z.number()]),
  icon: z.string().optional(),
}));
export const TagList = def("TagList", "A title and a row of tags in the metadata panel.", z.object({
  title: z.string(),
  tags: z.array(Tag.ref),
}));
export const Link = def("Link", "A title and a clickable link in the metadata panel.", z.object({
  title: z.string(),
  text: z.string(),
  url: z.string(),
}));
export const Separator = def("Separator", "A divider in the metadata panel.", z.object({}));

const block = z.union([
  Markdown.ref, Heading.ref, Callout.ref, Stat.ref, Table.ref, BarChart.ref, LineChart.ref, Image.ref, Code.ref,
]);
const meta = z.union([Label.ref, TagList.ref, Link.ref, Separator.ref]);

export const Detail = def(
  "Detail",
  "A full screen of rich content with an optional metadata panel. Use for explanations, reports and one thing in depth.",
  z.object({
    content: z.array(block),
    metadata: z.array(meta).optional(),
    actions: z.array(Button.ref).optional(),
  }),
);

// ─── Form fields ───

export const TextField = def("TextField", "A one-line text input.", z.object({
  name: z.string(),
  title: z.string(),
  placeholder: z.string().optional(),
  value: reactive(z.string().optional()),
  info: z.string().optional(),
  rules: z.object({}).passthrough().optional().describe("e.g. { required: true, minLength: 3, email: true }"),
}));
export const TextArea = def("TextArea", "A multi-line text input.", z.object({
  name: z.string(),
  title: z.string(),
  placeholder: z.string().optional(),
  value: reactive(z.string().optional()),
  rules: z.object({}).passthrough().optional(),
}));
export const PasswordField = def("PasswordField", "A secret input. Its value is never shown.", z.object({
  name: z.string(),
  title: z.string(),
  placeholder: z.string().optional(),
}));
export const Dropdown = def(
  "Dropdown",
  "Pick one option. In a Form it is a field; as a List or Grid `dropdown` it filters the screen through its $variable.",
  z.object({
    name: z.string(),
    title: z.string(),
    options: z.array(Option.ref),
    value: reactive(z.string().optional()),
  }),
);
export const Checkbox = def("Checkbox", "A yes/no field.", z.object({
  name: z.string(),
  label: z.string(),
  value: reactive(z.boolean().optional()),
}));
export const DatePicker = def("DatePicker", "A date (and time) field. Values are ISO dates.", z.object({
  name: z.string(),
  title: z.string(),
  value: reactive(z.string().optional()),
  dateOnly: z.boolean().optional(),
}));
export const TagPicker = def("TagPicker", "Pick several options.", z.object({
  name: z.string(),
  title: z.string(),
  options: z.array(Option.ref),
  value: reactive(z.array(z.string()).optional()),
}));
export const Description = def("Description", "Read-only text inside a Form.", z.object({
  text: z.string(),
  title: z.string().optional(),
}));

const field = z.union([
  TextField.ref, TextArea.ref, PasswordField.ref, Dropdown.ref, Checkbox.ref, DatePicker.ref, TagPicker.ref, Description.ref,
]);

export const Form = def(
  "Form",
  "A screen of fields the user fills in. `submit` runs when they press ⌘↵; the form's values reach the action.",
  z.object({
    name: z.string(),
    fields: z.array(field),
    submit: z.optional(Button.ref),
    actions: z.array(Button.ref).optional(),
  }),
);

// ─── Rows, tiles and screens ───

/** A screen an Item or Tile opens (Enter). Declared lazily because screens contain items. */
const screenRef = (): z.ZodType => z.union([List.ref, Grid.ref, Detail.ref, Form.ref]);

export const Item = def(
  "Item",
  "A row in a List. `screen` opens on Enter; `detail` shows in the side panel when the List has showDetail.",
  z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    accessories: z.array(z.union([Tag.ref, Note.ref])).optional(),
    icon: z.string().optional(),
    actions: z.array(Button.ref).optional(),
    get screen() {
      return screenRef().optional();
    },
    detail: z.optional(Detail.ref),
    keywords: z.array(z.string()).optional(),
  }),
);

export const Section = def("Section", "A titled group of rows in a List.", z.object({
  title: z.string(),
  items: z.array(Item.ref),
  subtitle: z.string().optional(),
}));

export const List = def(
  "List",
  "A searchable list screen. Use for options to compare, results, anything the user picks from.",
  z.object({
    children: z.array(z.union([Section.ref, Item.ref])),
    placeholder: z.string().optional().describe("search bar placeholder"),
    dropdown: z.optional(Dropdown.ref),
    showDetail: z.boolean().optional(),
    empty: z.optional(Empty.ref),
    actions: z.array(Button.ref).optional(),
  }),
);

export const Tile = def("Tile", "An image tile in a Grid. `screen` opens on Enter.", z.object({
  image: z.string().describe("https URL, a hex color like #FF5A1F, or an emoji"),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  actions: z.array(Button.ref).optional(),
  get screen() {
    return screenRef().optional();
  },
  keywords: z.array(z.string()).optional(),
}));

export const GridSection = def("GridSection", "A titled group of tiles in a Grid.", z.object({
  title: z.string(),
  tiles: z.array(Tile.ref),
}));

export const Grid = def("Grid", "A grid of images: photos, products, colors, places.", z.object({
  children: z.array(z.union([GridSection.ref, Tile.ref])),
  columns: z.number().optional().describe("1 to 8, default 5"),
  aspect: z.enum(["1", "3/2", "2/3", "4/3", "3/4", "16/9", "9/16"]).optional(),
  placeholder: z.string().optional(),
  dropdown: z.optional(Dropdown.ref),
  empty: z.optional(Empty.ref),
  actions: z.array(Button.ref).optional(),
}));

// ─── Raycast-native custom actions ───

export const Copy = defineAction({
  name: "Copy",
  description: "Copy text to the clipboard.",
  params: z.object({ text: z.string() }),
});
export const Paste = defineAction({
  name: "Paste",
  description: "Paste text into the app the user was in before Raycast.",
  params: z.object({ text: z.string() }),
});

export const RAYCAST_SCREENS = ["List", "Grid", "Detail", "Form"] as const;

export const raycastLibrary = createLibrary({
  id: "openui-raycast",
  root: "List",
  components: [
    List, Section, Item, Grid, GridSection, Tile, Detail, Form,
    Tag, Note, Button, Option, Empty,
    Markdown, Heading, Callout, Stat, Table, BarChart, LineChart, Image, Code,
    Label, TagList, Link, Separator,
    TextField, TextArea, PasswordField, Dropdown, Checkbox, DatePicker, TagPicker, Description,
  ],
  componentGroups: [
    { name: "Screens (exactly one as root)", components: ["List", "Grid", "Detail", "Form"] },
    { name: "List and Grid content", components: ["Section", "Item", "GridSection", "Tile", "Tag", "Note", "Empty"] },
    { name: "Detail content", components: ["Markdown", "Heading", "Callout", "Stat", "Table", "BarChart", "LineChart", "Image", "Code"] },
    { name: "Detail metadata", components: ["Label", "TagList", "Link", "Separator"] },
    { name: "Form fields", components: ["TextField", "TextArea", "PasswordField", "Dropdown", "Checkbox", "DatePicker", "TagPicker", "Description", "Option"] },
    { name: "Actions", components: ["Button"] },
  ],
  actions: [Copy, Paste],
});

/** The system prompt for raycastLibrary: lang-core's generator plus Raycast-specific rules and examples. */
export function raycastPrompt(options: { tools?: PromptOptions["tools"]; editMode?: boolean } = {}): string {
  const hasTools = !!options.tools?.length;
  return raycastLibrary.prompt({
    ...(options.editMode ? { editMode: true } : {}),
    preamble: RAYCAST_PREAMBLE,
    additionalRules: RAYCAST_RULES,
    examples: RAYCAST_EXAMPLES,
    ...(hasTools ? { tools: options.tools, toolExamples: RAYCAST_TOOL_EXAMPLES } : {}),
  });
}
