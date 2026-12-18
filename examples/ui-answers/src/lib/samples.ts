/**
 * Samples for Browse Examples. These are written by hand (labelled so in the UI) and replayed at
 * model speed, so every kind of screen can be seen without a key. Live answers come from Ask with UI.
 */
import { RAYCAST_EXAMPLES, RAYCAST_TOOL_EXAMPLES } from "openui-raycast";

export interface Sample {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  program: string;
  /** Uses OpenUI's general components (standardLibrary) instead of the Raycast ones. */
  standard?: boolean;
  /** Needs the Monid key to fill in live data. */
  live?: boolean;
}

const [LAPTOPS, MEETING, REPORT] = RAYCAST_EXAMPLES;

const TRIP = `root = Grid([days, food], 3, "4/3", "Filter the trip")
days = GridSection("Three days in Lisbon", [d1, d2, d3])
food = GridSection("Where to eat", [f1, f2])
d1 = Tile("#FF5A1F", "Day 1: Alfama", "Castle, trams, fado", [Button("Ask About Day 1", @ToAssistant("More detail on day 1 in Alfama"))], day1)
d2 = Tile("#FF8A3D", "Day 2: Belém", "Tower, monastery, pastries")
d3 = Tile("#FFC24B", "Day 3: Sintra", "Palaces in the hills")
f1 = Tile("🐟", "Seafood in Cais do Sodré", "Grilled sardines")
f2 = Tile("🥐", "Pastéis de Belém", "Since 1837")
day1 = Detail([Heading("Day 1: Alfama"), Markdown("Start at São Jorge Castle at opening time.\\nWalk down through Alfama's lanes.\\nEnd with dinner and fado."), Callout("Tram 28 is crowded after 10 am. Walk or go early.", "warning")], [Label("Walking", "about 6 km"), TagList("Good for", [Tag("History", "orange"), Tag("Views", "blue")])])
`;

const DASHBOARD = `root = Stack([title, kpis, plans, Button("Explain the Drop in Team", @ToAssistant("Why did Team revenue drop?"))])
title = Text("Q4 revenue", "heading")
kpis = Stack([Metric("Revenue (€M)", 4.2), Metric("Growth (%)", 18), Tag("Ahead of plan", "green")], "row")
plans = Table([Col("Plan", ["Free", "Pro", "Team"]), Col("Customers", [8200, 1450, 120]), Col("Revenue (€k)", [0, 3100, 1100])])
`;

export const SAMPLES: Sample[] = [
  { id: "compare", title: "Compare Options", subtitle: "A List with sections, tags and a screen per item", icon: "List", program: LAPTOPS },
  { id: "plan", title: "Plan a Trip", subtitle: "A Grid of tiles that open details", icon: "AppWindowGrid3x3", program: TRIP },
  { id: "book", title: "Book a Meeting", subtitle: "A Form whose values go back to the model", icon: "Calendar", program: MEETING },
  { id: "report", title: "Quarterly Report", subtitle: "A Detail with a chart, a table and metadata", icon: "BarChart", program: REPORT },
  { id: "general", title: "General OpenUI Components", subtitle: "Stack, Text, Metric, Tag and Table, mapped onto Raycast", icon: "Layers", program: DASHBOARD, standard: true },
  { id: "live", title: "Live Posts from X", subtitle: "A Query to Monid that runs after the answer streams", icon: "Globe", program: RAYCAST_TOOL_EXAMPLES[0], live: true },
];
