import type { F13LanguageCode } from "@/lib/f13/types";

export type PromptCategory =
  | "Real-world objects"
  | "Engineering"
  | "Architecture"
  | "Gaming experiments"
  | "Education"
  | "Charts and structured diagrams"
  | "Maps";

export type PromptStatus = "documented" | "experimental";

export interface ExamplePrompt {
  id: string;
  category: PromptCategory;
  title: string;
  prompt: string;
  status: PromptStatus;
  recommendedLabels?: boolean;
  recommendedLanguage?: F13LanguageCode;
  recommendedPhoto?: boolean;
}

export const PROMPT_CATEGORIES: readonly PromptCategory[] = [
  "Real-world objects",
  "Engineering",
  "Architecture",
  "Gaming experiments",
  "Education",
  "Charts and structured diagrams",
  "Maps",
] as const;

export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  // Real-world objects
  {
    id: "rw-bicycle",
    category: "Real-world objects",
    title: "Red bicycle (side view)",
    prompt: "a red bicycle, side view",
    status: "documented",
    recommendedPhoto: true,
  },
  {
    id: "rw-ubahn",
    category: "Real-world objects",
    title: "Yellow Berlin U-Bahn train",
    prompt: "a yellow Berlin U-Bahn train",
    status: "documented",
  },
  {
    id: "rw-sports-car",
    category: "Real-world objects",
    title: "Vintage sports car",
    prompt: "a vintage sports car",
    status: "experimental",
  },
  {
    id: "rw-guitar",
    category: "Real-world objects",
    title: "Acoustic guitar (labelled)",
    prompt: "an acoustic guitar",
    status: "documented",
    recommendedLabels: true,
    recommendedLanguage: "en",
  },
  {
    id: "rw-espresso",
    category: "Real-world objects",
    title: "Espresso machine (labelled)",
    prompt: "an espresso machine",
    status: "documented",
    recommendedLabels: true,
  },

  // Engineering
  {
    id: "eng-engine",
    category: "Engineering",
    title: "Four-stroke petrol engine cross-section",
    prompt: "a labelled cross-section of a four-stroke petrol engine",
    status: "experimental",
  },
  {
    id: "eng-exploded-bike",
    category: "Engineering",
    title: "Exploded bicycle assembly",
    prompt: "an exploded assembly drawing of a bicycle",
    status: "experimental",
  },
  {
    id: "eng-four-bar",
    category: "Engineering",
    title: "Four-bar linkage mechanism",
    prompt: "a four-bar linkage mechanism",
    status: "experimental",
  },
  {
    id: "eng-gearbox",
    category: "Engineering",
    title: "Gearbox internal components",
    prompt: "a gearbox with its internal components visible",
    status: "experimental",
  },
  {
    id: "eng-flange",
    category: "Engineering",
    title: "Orthographic mechanical flange",
    prompt: "an orthographic engineering drawing of a mechanical flange",
    status: "experimental",
  },
  {
    id: "eng-hydraulic",
    category: "Engineering",
    title: "Hydraulic pump & cylinder circuit",
    prompt: "a hydraulic circuit with a pump and cylinder",
    status: "experimental",
  },

  // Architecture
  {
    id: "arch-brandenburg",
    category: "Architecture",
    title: "The Brandenburg Gate",
    prompt: "the Brandenburg Gate",
    status: "documented",
  },
  {
    id: "arch-colosseum",
    category: "Architecture",
    title: "Roman Colosseum cross-section",
    prompt: "a cross-section of the Roman Colosseum",
    status: "experimental",
  },
  {
    id: "arch-castle",
    category: "Architecture",
    title: "Medieval castle floor plan",
    prompt: "a top-down floor plan of a medieval castle",
    status: "experimental",
  },
  {
    id: "arch-cathedral",
    category: "Architecture",
    title: "Isometric Gothic cathedral",
    prompt: "an isometric illustration of a Gothic cathedral",
    status: "experimental",
  },

  // Gaming experiments
  {
    id: "game-topdown-car",
    category: "Gaming experiments",
    title: "Top-down 2D racing car",
    prompt: "a top-down sports car for a 2D racing game",
    status: "experimental",
  },
  {
    id: "game-knight",
    category: "Gaming experiments",
    title: "Medieval knight (side view)",
    prompt: "a medieval knight viewed from the side",
    status: "experimental",
  },
  {
    id: "game-chest",
    category: "Gaming experiments",
    title: "Fantasy treasure chest",
    prompt: "a fantasy treasure chest",
    status: "experimental",
  },
  {
    id: "game-robot",
    category: "Gaming experiments",
    title: "Cartoon robot character",
    prompt: "a cartoon robot character",
    status: "documented",
  },
  {
    id: "game-dungeon",
    category: "Gaming experiments",
    title: "Top-down dungeon map (5 rooms)",
    prompt: "a top-down dungeon map with five rooms",
    status: "experimental",
  },
  {
    id: "game-dino-bike",
    category: "Gaming experiments",
    title: "Dinosaur + bicycle hybrid creature",
    prompt: "an imaginary creature combining a dinosaur and a bicycle",
    status: "experimental",
  },
  {
    id: "game-iso-city",
    category: "Gaming experiments",
    title: "Isometric futuristic city building",
    prompt: "a futuristic city building in isometric perspective",
    status: "experimental",
  },
  {
    id: "game-tower",
    category: "Gaming experiments",
    title: "Fantasy tower defence structure",
    prompt: "a fantasy tower defence structure",
    status: "experimental",
  },

  // Education
  {
    id: "edu-plant-cell",
    category: "Education",
    title: "Labelled plant cell",
    prompt: "a labelled plant cell",
    status: "documented",
  },
  {
    id: "edu-heart",
    category: "Education",
    title: "The human heart",
    prompt: "the human heart, labelled",
    status: "documented",
    recommendedPhoto: true,
  },
  {
    id: "edu-solar-system",
    category: "Education",
    title: "The solar system",
    prompt: "the solar system",
    status: "documented",
  },
  {
    id: "edu-water-cycle",
    category: "Education",
    title: "The water cycle",
    prompt: "the water cycle",
    status: "documented",
  },
  {
    id: "edu-free-body",
    category: "Education",
    title: "Free-body diagram (30° incline)",
    prompt: "free-body diagram of a block on a 30-degree incline",
    status: "documented",
  },

  // Charts and structured diagrams
  {
    id: "chart-bar",
    category: "Charts and structured diagrams",
    title: "Product sales bar chart",
    prompt:
      "a bar chart comparing three products with sales of 120, 180 and 240",
    status: "documented",
  },
  {
    id: "chart-sequence",
    category: "Charts and structured diagrams",
    title: "Login sequence diagram",
    prompt: "a sequence diagram of a user logging into an application",
    status: "documented",
  },
  {
    id: "chart-flowchart",
    category: "Charts and structured diagrams",
    title: "Pull request merge flowchart",
    prompt: "a flowchart showing how a pull request is merged",
    status: "documented",
  },
  {
    id: "chart-timeline",
    category: "Charts and structured diagrams",
    title: "Timeline of the Berlin Wall",
    prompt:
      "timeline of the Berlin Wall: built 1961, Kennedy's speech 1963, fall 1989, reunification 1990",
    status: "documented",
  },

  // Maps
  {
    id: "map-berlin",
    category: "Maps",
    title: "Berlin landmarks map",
    prompt:
      "map of Berlin with the Brandenburg Gate, Alexanderplatz and Tempelhofer Feld marked",
    status: "documented",
  },
  {
    id: "map-germany",
    category: "Maps",
    title: "Germany major cities",
    prompt: "map of Germany with Berlin, Hamburg and Munich marked",
    status: "documented",
  },
  {
    id: "map-europe",
    category: "Maps",
    title: "Europe highlighted countries",
    prompt: "map of Europe highlighting Germany, France and Italy",
    status: "documented",
  },
];

/**
 * Local sample SVG used on initial load so the team can immediately inspect
 * layers, test element manipulation, palette replacement, and exports before
 * making a live F13 Espresso API call.
 */
export const SAMPLE_LOCAL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
  <defs>
    <linearGradient id="frame-shine" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ef4444" />
      <stop offset="100%" stop-color="#b91c1c" />
    </linearGradient>
  </defs>
  <g id="ground-shadow" opacity="0.18">
    <ellipse cx="400" cy="432" rx="255" ry="18" fill="#0f172a" />
  </g>
  <g id="rear-wheel">
    <circle cx="220" cy="340" r="88" fill="none" stroke="#1e293b" stroke-width="14" />
    <circle cx="220" cy="340" r="76" fill="none" stroke="#94a3b8" stroke-width="3" />
    <circle cx="220" cy="340" r="14" fill="#334155" />
    <line x1="220" y1="264" x2="220" y2="416" stroke="#cbd5e1" stroke-width="2" />
    <line x1="144" y1="340" x2="296" y2="340" stroke="#cbd5e1" stroke-width="2" />
    <line x1="166" y1="286" x2="274" y2="394" stroke="#cbd5e1" stroke-width="2" />
    <line x1="274" y1="286" x2="166" y2="394" stroke="#cbd5e1" stroke-width="2" />
  </g>
  <g id="front-wheel">
    <circle cx="575" cy="340" r="88" fill="none" stroke="#1e293b" stroke-width="14" />
    <circle cx="575" cy="340" r="76" fill="none" stroke="#94a3b8" stroke-width="3" />
    <circle cx="575" cy="340" r="14" fill="#334155" />
    <line x1="575" y1="264" x2="575" y2="416" stroke="#cbd5e1" stroke-width="2" />
    <line x1="499" y1="340" x2="651" y2="340" stroke="#cbd5e1" stroke-width="2" />
    <line x1="521" y1="286" x2="629" y2="394" stroke="#cbd5e1" stroke-width="2" />
    <line x1="629" y1="286" x2="521" y2="394" stroke="#cbd5e1" stroke-width="2" />
  </g>
  <g id="bicycle-frame">
    <path d="M220 340 L365 340 L495 215 L315 215 Z" fill="none" stroke="#dc2626" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" />
    <line x1="365" y1="340" x2="315" y2="172" stroke="#dc2626" stroke-width="10" stroke-linecap="round" />
    <line x1="575" y1="340" x2="480" y2="155" stroke="#dc2626" stroke-width="10" stroke-linecap="round" />
    <circle cx="365" cy="340" r="24" fill="#f8fafc" stroke="#475569" stroke-width="5" />
    <line x1="365" y1="340" x2="398" y2="378" stroke="#475569" stroke-width="6" stroke-linecap="round" />
    <rect x="386" y="373" width="26" height="9" rx="4" fill="#0f172a" />
  </g>
  <g id="saddle-and-handlebars">
    <path d="M275 166 Q315 154 352 168 Q336 180 282 178 Z" fill="#1e293b" />
    <path d="M475 155 L525 148 Q550 148 548 172 Q546 190 520 190" fill="none" stroke="#334155" stroke-width="9" stroke-linecap="round" />
    <rect x="508" y="185" width="22" height="10" rx="5" fill="#d97706" />
  </g>
  <g id="labels">
    <line x1="315" y1="158" x2="315" y2="112" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3" />
    <text x="315" y="102" text-anchor="middle" font-family="Saans, Helvetica Neue, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Saddle</text>
    <line x1="528" y1="145" x2="575" y2="105" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3" />
    <text x="582" y="102" font-family="Saans, Helvetica Neue, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Handlebars</text>
    <line x1="405" y1="215" x2="405" y2="145" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3" />
    <text x="405" y="136" text-anchor="middle" font-family="Saans, Helvetica Neue, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Top Tube</text>
    <line x1="220" y1="432" x2="220" y2="472" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3" />
    <text x="220" y="490" text-anchor="middle" font-family="Saans, Helvetica Neue, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Rear Wheel</text>
    <line x1="575" y1="432" x2="575" y2="472" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3" />
    <text x="575" y="490" text-anchor="middle" font-family="Saans, Helvetica Neue, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Front Wheel</text>
  </g>
</svg>`;
