export const INTRO_STORAGE_KEY = "bluemind:brand-intro:v2";
export const INTRO_LOGO = "/images/brand/bluemind-geometric-logo.png";
export const INTRO_PROMPT = "I need a website for my caf\u00e9.";
export const INTRO_CARDS = [
  { file: "01-cafe-lilla.png", name: "Caf\u00e9 Lilla", ratio: 722 / 390 },
  { file: "02-tavola.png", name: "Tavola", ratio: 722 / 391 },
  { file: "03-pace-run-club.png", name: "Pace Run Club", ratio: 722 / 387 },
  { file: "04-react-editor.png", name: "React editor", ratio: 900 / 480 },
  { file: "05-css-editor.png", name: "CSS editor", ratio: 900 / 480 },
] as const;
export const introAsset = (file: string) => `/images/intro/${file}`;
export const INTRO_TIMING = {
  typing: 450, typed: 1800, send: 2340, orbit: 3650,
  converge: 7380, assembled: 8080, flight: 8850, end: 10500,
} as const;
