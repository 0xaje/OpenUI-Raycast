/**
 * standardLibrary: OpenUI's general components as defined by the 1.0 conformance library
 * (Stack, Card, Text, Tag, Metric, Button, Form, Input, Select, SelectItem, Table, Col).
 *
 * Programs written for OpenUI's general components lower onto Raycast screens with the rules in
 * src/lower/standard.ts. Signatures match spec/fixtures/1.0/library.json exactly (tested).
 */
import { action, createLibrary, defineAction, defineComponent, defineFunction, steps } from "@openuidev/lang-core";
import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod";

const def = <T extends z.ZodObject>(name: string, description: string, props: T) =>
  defineComponent({ name, description, props, component: null });

export const CopyToClipboard = defineAction({
  name: "CopyToClipboard",
  description: "Copies text to the clipboard",
  params: z.object({ text: z.string() }),
});

const SText = def("Text", "A run of text", z.object({
  text: z.string(),
  variant: z.enum(["body", "heading"]).optional(),
}));
const STag = def("Tag", "A small colored label", z.object({
  text: z.string(),
  color: z.enum(["gray", "green", "red"]).optional(),
}));
const SMetric = def("Metric", "A labeled number", z.object({
  label: z.string(),
  value: z.number(),
}));
const SButton = def("Button", "A clickable button", z.object({
  label: z.string(),
  action: action().optional(),
  variant: z.enum(["primary", "secondary"]).optional(),
  share: z.union([CopyToClipboard.ref, steps.OpenUrl.ref]).optional(),
}));
const SSelectItem = def("SelectItem", "One option of a Select", z.object({
  value: z.string(),
  label: z.string(),
}));
const SInput = def("Input", "A text field", z.object({
  name: z.string(),
  placeholder: z.string().optional(),
  value: reactive(z.string().optional()),
  rules: z.object({}).optional(),
}));
const SSelect = def("Select", "A dropdown", z.object({
  name: z.string(),
  items: z.array(SSelectItem.ref),
  value: reactive(z.string().optional()),
}));
const SCol = def("Col", "One table column: a header and its cell values", z.object({
  label: z.string(),
  data: z.array(z.any()).optional(),
}));
const STable = def("Table", "A table built from columns", z.object({
  columns: z.array(SCol.ref),
}));

/** Any fixture component: the fixture's layout slots accept components only (spec 8.4). */
const anyComponent = (): z.ZodType =>
  z.union([SStack.ref, SCard.ref, SText.ref, STag.ref, SMetric.ref, SButton.ref, SForm.ref, SInput.ref, SSelect.ref, SSelectItem.ref, STable.ref, SCol.ref]);

const SStack = def("Stack", "Lays out children in a column or a row", z.object({
  get children() {
    return z.array(anyComponent());
  },
  direction: z.enum(["row", "column"]).optional(),
}));
const SCard = def("Card", "A titled container", z.object({
  title: z.string(),
  get children() {
    return z.array(anyComponent()).optional();
  },
}));
const SForm = def("Form", "Groups its inputs under a form name", z.object({
  name: z.string(),
  get children() {
    return z.array(anyComponent());
  },
}));

export const Upper = defineFunction({
  name: "Upper",
  description: "The text in upper case",
  params: z.object({ text: z.string() }),
  returns: z.string(),
  fn: ({ text }) => String(text ?? "").toUpperCase(),
});

export const STANDARD_COMPONENTS = [
  "Stack", "Card", "Text", "Tag", "Metric", "Button", "Form", "Input", "Select", "SelectItem", "Table", "Col",
] as const;

export const standardLibrary = createLibrary({
  id: "openui-standard",
  root: "Stack",
  components: [SStack, SCard, SText, STag, SMetric, SButton, SForm, SInput, SSelect, SSelectItem, STable, SCol],
  functions: [Upper],
  actions: [CopyToClipboard],
});
