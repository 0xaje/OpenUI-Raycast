# How OpenUI becomes Raycast UI

`lower()` (packages/openui-raycast/src/lower) turns the evaluated OpenUI tree into a plain **Screen** model, and
`render/` draws that model with `@raycast/api`. Lowering is pure: the same tree always gives the same screen. Every
official fixture's screen is snapshotted in `test/__snapshots__/render-fixtures.test.tsx.snap`, so any change to a
rule shows up in review.

## raycastLibrary: one to one

The default library is shaped like Raycast, so each component maps onto one Raycast primitive.

| OpenUI | Raycast |
|---|---|
| `List(children, placeholder, dropdown, showDetail, empty, actions)` | `List` (+ `searchBarAccessory`, `isShowingDetail`, `List.EmptyView`) |
| `Section(title, items, subtitle)` / loose `Item`s | `List.Section` (loose items share one untitled section, order kept) |
| `Item(title, subtitle, accessories, icon, actions, screen, detail, keywords)` | `List.Item`; `screen` → first action `Action.Push` ("Show Details", Enter); `detail` → `List.Item.Detail` |
| `Tag(text, color)` / `Note(text, icon)` | accessory `{ tag }` / `{ text, icon }` |
| `Grid(children, columns, aspect, …)`, `GridSection`, `Tile(image, …)` | `Grid`, `Grid.Section`, `Grid.Item`; `image` is an https URL, a hex colour, or an emoji |
| `Detail(content, metadata, actions)` | `Detail`: content blocks become markdown, metadata becomes `Detail.Metadata` |
| `Markdown`, `Heading`, `Callout`, `Stat`, `Table`, `Code`, `Image` | markdown (plain-text props are escaped; single newlines become paragraphs) |
| `BarChart`, `LineChart` | an SVG drawn in the support folder, shown with a `file://` URL (Unicode bars if it can't be drawn) |
| `Label`, `TagList`, `Link`, `Separator` | `Detail.Metadata.*` (a `Link` without http(s) becomes a `Label`) |
| `Form(name, fields, submit, actions)` | `Form`; `submit` is the first action (⌘↵) and runs only when every field's rules pass |
| `TextField`, `TextArea`, `PasswordField`, `Dropdown`, `Checkbox`, `DatePicker`, `TagPicker`, `Description` | the matching `Form.*` item, controlled through lang-core's state (bindings, form state, defaults) |
| `Button(title, action, icon, style)` | `Action` running the OpenUI action plan (`@ToAssistant`, `@OpenUrl`, `@Set`, `@Run`, `@Copy`, `@Paste`, …) |

## General components (standardLibrary): chosen by rule

Raycast has no free layout, so a program written with OpenUI's general components (`Stack`, `Card`, `Text`, `Tag`,
`Metric`, `Button`, `Form`, `Input`, `Select`, `Table`, `Col`) becomes one of the four screens. Nested `Stack`s are
flattened first. The first rule that matches wins:

| Rule | When | Screen |
|---|---|---|
| **S0 page form** | an `Input` or `Select` outside any `Form` (page-level state) | `Form` with every field; other content as descriptions |
| **S1 form** | exactly one `Form` and fewer than two `Card`s | `Form`; content before and after it as descriptions; its first button submits |
| **S2 list** | two or more `Card`s or `Form`s side by side | `List`: one row per Card (title, first text as subtitle, tags and metrics as accessories, the rest in the side panel); forms open with Push |
| **S3 table** | one `Table` with six columns or fewer, no Cards | `List`: one row per table row, other columns as accessories; metrics and tags in a Summary section |
| **S4 detail** | anything else | `Detail`: text, cards and tables as markdown; top-level metrics and tags as metadata; buttons as actions |

Every button becomes an action in the panel (⌘K). A `Button`'s `share` slot becomes a second action. A component
with no mapping is never blank: it shows a labelled note and is listed in Inspect Answer.

## Rules that hold everywhere

- **Ids are statement ids.** Items, fields and actions keep their OpenUI statement name as their Raycast id, so the
  selection stays put while rows stream in and pushed screens find their live content.
- **No placeholder rows.** Unresolved references are left out (spec section 4.5). While text streams, Raycast's
  loading bar shows instead.
- **Pushed screens stay live.** They read the answer from a shared session by id, outside React context (which
  Raycast doesn't carry into pushed screens).
- **Push depth is limited** to six levels, so a runaway program can't nest forever.
