import type { Theme } from "./backgrounds.ts";
import type { CostumeData } from "./costume-shapes.ts";

// Every costume is modeled in code, one file each in ./costumes (see
// costume-shapes.ts). The Halloween and Christmas ones follow Vercel's
// Lil Pix logo.
type Look = {
  /** The head's color; left out, the head keeps the shell the user chose. */
  shell?: string;
  /** LED lenses while they're off. */
  leds?: string;
  screen?: string;
  eyes?: string;
  /** Light the shell gives off by itself. */
  glow?: string;
  /** For a helmet worn over the whole head: the head's size inside it. */
  head?: number;
};
type CostumeDef = Look & {
  label: string;
  /** The menu's swatch, for a costume that keeps the user's shell. */
  swatch?: string;
  /** Overrides for light mode. */
  light?: Partial<Look>;
  upsideDown?: boolean;
  aliases?: string[];
};

const RACING = {
  racer: {
    label: "Racer",
    aliases: ["vrc", "vercel racing", "helmet", "driver", "race", "f1"],
    // The head shows through the visor in its own colors, small enough to fit
    // inside (costumes/racer.ts).
    head: 0.72,
    swatch: "#141518",
  },
} satisfies Record<string, CostumeDef>;

const CHRISTMAS = {
  // Santa, Elf and Tangle keep the user's shell, as in the logo.
  santa: {
    label: "Santa",
    aliases: ["santa claus", "father christmas", "saint nick", "kris kringle", "ho ho ho"],
    swatch: "#d8262f",
  },
  elf: { label: "Elf", aliases: ["santa's helper", "bell", "hat"], swatch: "#36a04a" },
  reindeer: {
    label: "Reindeer",
    aliases: ["rudolph", "antlers", "sleigh", "bell"],
    shell: "#a3704a",
    leds: "#452f1e",
    screen: "#1f140c",
    eyes: "#fff8ee",
  },
  snowman: {
    label: "Snowy",
    aliases: ["snowman", "snow", "frosty", "top hat", "scarf", "winter"],
    shell: "#f4f2ee",
    leds: "#2c2927",
    screen: "#302b26",
    light: { shell: "#e6e4df" },
  },
  tree: {
    label: "Tree",
    aliases: ["christmas tree", "fir", "star", "lights"],
    shell: "#2e7a4c",
    leds: "#12311e",
    screen: "#0b1b11",
  },
  gift: {
    label: "Present",
    aliases: ["gift", "ribbon", "bow", "box"],
    shell: "#d9aa32",
    leds: "#5c4216",
    screen: "#1f1508",
  },
  bauble: {
    label: "Bauble",
    aliases: ["ornament", "glitter", "branch"],
    shell: "#ce1e2c",
    leds: "#520c12",
    screen: "#1f0709",
  },
  pudding: {
    label: "Pudding",
    aliases: ["christmas pudding", "figgy", "holly", "icing", "dessert"],
    shell: "#8a5636",
    leds: "#2a1810",
    screen: "#2a1810",
    eyes: "#fff6ea",
  },
  gingerbread: {
    label: "Gingerbread House",
    aliases: ["biscuit", "cookie", "gumdrops", "icing", "chimney"],
    shell: "#96582c",
    leds: "#5a3418",
    screen: "#24140a",
  },
  light: {
    label: "Light",
    aliases: ["fairy light", "bulb", "lamp"],
    shell: "#2e82e6",
    leds: "#123464",
    screen: "#07122b",
    eyes: "#f4faff",
    glow: "#1f6fe0",
  },
  tangle: {
    label: "Tangle",
    aliases: ["fairy lights", "string lights", "cable", "bulbs"],
    swatch: "#3f7d49",
  },
  frozen: {
    label: "Frozen",
    aliases: ["ice", "icicles", "frost", "cold", "winter"],
    shell: "#c0dce8",
    leds: "#4e7392",
    screen: "#1a2f42",
    eyes: "#f3fbff",
    light: { shell: "#aed0e0" },
  },
  snowdrift: {
    label: "Snowdrift",
    aliases: ["snow", "winter", "drift"],
    shell: "#8e9add",
    leds: "#393e5b",
    screen: "#121631",
  },
  puffer: {
    label: "Puffer",
    aliases: ["jacket", "coat", "down", "zip", "winter"],
    shell: "#e9c224",
    leds: "#7a5a08",
    screen: "#231b05",
  },
  yav: {
    label: "Yav",
    aliases: ["snowboard", "snowboarder", "beanie", "bobble hat"],
    shell: "#92d7a8",
    leds: "#3d5a47",
    screen: "#0c1a10",
  },
  woodie: {
    label: "Woodie",
    aliases: ["ski", "skis", "skier", "beanie", "bobble hat"],
    shell: "#ebe5d6",
    leds: "#797368",
    screen: "#3a3124",
    eyes: "#fff8ea",
    light: { shell: "#ddd6c5" },
  },
} satisfies Record<string, CostumeDef>;

const THANKSGIVING = {
  turkey: {
    label: "Turkey",
    aliases: ["gobble", "tom", "feathers", "tail fan"],
    shell: "#8b5a35",
    leds: "#3a2414",
    screen: "#1a0f08",
    eyes: "#fff1d6",
  },
  pilgrim: {
    label: "Pilgrim",
    aliases: ["buckle hat", "capotain", "mayflower"],
    shell: "#efe6d4",
    leds: "#8f8471",
    screen: "#211d17",
    light: { shell: "#e2d8c4" },
  },
  "pumpkin-pie": {
    label: "Pumpkin Pie",
    aliases: ["pie", "dessert", "whipped cream", "slice"],
    shell: "#f3d7a6",
    leds: "#9a7444",
    screen: "#2a1c0e",
    light: { shell: "#ecca90" },
  },
  maple: {
    label: "Maple",
    aliases: ["autumn", "fall", "leaves", "harvest"],
    shell: "#3e5a3b",
    leds: "#1a2a19",
    screen: "#0c140b",
    eyes: "#ffe2a8",
  },
  acorn: {
    label: "Acorn",
    aliases: ["oak", "nut", "squirrel"],
    shell: "#c98d45",
    leds: "#5e3c17",
    screen: "#24170a",
  },
} satisfies Record<string, CostumeDef>;

// In festival order, named as in Gujarat.
const DIWALI = {
  "vagh-baras": {
    label: "Vagh Baras",
    aliases: ["vasu baras", "govatsa dwadashi", "cow", "calf"],
    shell: "#f1ebe0",
    leds: "#8f7a62",
    screen: "#221a12",
    light: { shell: "#e4dccd" },
  },
  dhanteras: {
    label: "Dhanteras",
    aliases: ["dhantrayodashi", "dhan teras", "gold", "kalash", "coins"],
    shell: "#1f6b56",
    leds: "#0b2d23",
    screen: "#06140f",
    eyes: "#fff1c4",
  },
  "kali-chaudas": {
    label: "Kali Chaudas",
    aliases: ["narak chaturdashi", "kali chaudashi", "nimbu mirchi", "chhoti diwali"],
    shell: "#2b2638",
    leds: "#100e16",
    screen: "#0c0a12",
    eyes: "#ff6a3d",
    light: { shell: "#433c56" },
  },
  diwali: {
    label: "Diwali",
    aliases: ["deepavali", "lakshmi puja", "diya", "lights"],
    shell: "#9b2335",
    leds: "#45101a",
    screen: "#1c060b",
    eyes: "#ffd877",
  },
  "bestu-varas": {
    label: "Bestu Varas",
    aliases: ["new year", "nutan varsh", "saal mubarak", "fireworks", "toran"],
    shell: "#2f3170",
    leds: "#15163a",
    screen: "#0b0b1f",
    light: { shell: "#3d4090" },
  },
  "bhai-bij": {
    label: "Bhai Bij",
    aliases: ["bhai dooj", "bhaiya dooj", "bhau beej", "tilak", "safa", "turban"],
    shell: "#3a5bab",
    leds: "#172752",
    screen: "#0b1328",
  },
} satisfies Record<string, CostumeDef>;

const HALLOWEEN = {
  frank: {
    label: "Frank",
    shell: "#60a43c",
    leds: "#213e16",
    screen: "#101d09",
  },
  drac: {
    label: "Drac",
    shell: "#dad7e8",
    leds: "#77728f",
    screen: "#271f3a",
    light: { shell: "#c4c2d1" },
  },
  spook: {
    label: "Spook",
    shell: "#f2f2f8",
    leds: "#9a9aa6",
    screen: "#27272c",
    light: { shell: "#e2e2e6" },
  },
  patch: {
    label: "Patch",
    shell: "#e26616",
    leds: "#411c05",
    screen: "#411c05",
    eyes: "#ffd166",
    light: { leds: "#491f06", screen: "#491f06" },
  },
  slime: {
    label: "Slime",
    shell: "#68c840",
    leds: "#285a15",
    screen: "#0c1807",
  },
  kitty: {
    label: "Kitty",
    shell: "#322e3e",
    leds: "#131118",
    screen: "#161320",
    eyes: "#ffd362",
    light: { shell: "#4f4862" },
  },
  wrapped: {
    label: "Wrapped",
    shell: "#d1bf9e",
    leds: "#6c583a",
    screen: "#1a140b",
  },
  devil: {
    label: "Devil",
    shell: "#e03638",
    leds: "#6a1212",
    screen: "#1a0607",
  },
  bat: { label: "Bat", shell: "#604c80", leds: "#271c3a", screen: "#130c1d" },
  "hanging-bat": {
    label: "Hanging Bat",
    shell: "#604c80",
    leds: "#271c3a",
    screen: "#130c1d",
    upsideDown: true,
  },
  witch: {
    label: "Witch",
    shell: "#8e67ca",
    leds: "#3f2566",
    screen: "#120a1e",
    light: { shell: "#865cc6" },
  },
  skully: {
    label: "Skully",
    shell: "#f8f1dd",
    leds: "#978b6f",
    screen: "#1d1812",
    light: { shell: "#e9e2d0", leds: "#a59779", screen: "#302b1e" },
  },
  wolf: { label: "Wolf", shell: "#925430", leds: "#482613", screen: "#1c0f08" },
  spider: {
    label: "Spider",
    shell: "#302e3f",
    leds: "#14131a",
    screen: "#0e0c16",
    light: { shell: "#403e54" },
  },
  flame: {
    label: "Flame",
    shell: "#f0e5cd",
    leds: "#a6906b",
    screen: "#30291d",
    eyes: "#fff8ea",
    light: { leds: "#a9936d", screen: "#3f3525" },
  },
  alien: {
    label: "Alien",
    shell: "#9ce452",
    leds: "#3a6315",
    screen: "#0d1405",
  },
  cauldron: {
    label: "Cauldron",
    shell: "#3d4048",
    leds: "#0a0a0c",
    screen: "#0a0b11",
    eyes: "#f5fff2",
    light: { shell: "#555a64", screen: "#161922" },
  },
  potion: {
    label: "Potion",
    // The logo fills its glass head with brew; the shell takes the brew's color.
    shell: "#55d447",
    leds: "#0c0c0d",
    screen: "#101110",
    light: { leds: "#7c7e83", screen: "#2a2b2a" },
  },
} satisfies Record<string, CostumeDef>;

// Newest first, as the menu lists them.
const FESTIVALS = {
  racing: RACING,
  christmas: CHRISTMAS,
  thanksgiving: THANKSGIVING,
  diwali: DIWALI,
  halloween: HALLOWEEN,
};

export const COSTUMES = {
  ...RACING,
  ...CHRISTMAS,
  ...THANKSGIVING,
  ...DIWALI,
  ...HALLOWEEN,
};

export type CostumeName = keyof typeof COSTUMES;

export const COSTUME_NAMES = Object.keys(COSTUMES) as CostumeName[];

/** cmdk item value for a costume; null is "No costume". */
export const costumeValue = (name: CostumeName | null) => `costume-${name ?? "none"}`;

export function costumeKeywords(name: CostumeName) {
  const costume: CostumeDef = COSTUMES[name];
  const festival = Object.entries(FESTIVALS).find(([, costumes]) => name in costumes)?.[0];
  return [costume.label, ...(costume.aliases ?? []), ...(festival ? [festival] : [])];
}

/** The color that stands for a costume in the menu. */
export function costumeSwatch(name: CostumeName) {
  const costume: CostumeDef = COSTUMES[name];
  return costume.swatch ?? costume.shell;
}

export function costumeLook(name: CostumeName, theme: Theme): Look {
  const costume: CostumeDef = COSTUMES[name];
  return theme === "light" ? { ...costume, ...costume.light } : costume;
}

const loaders = import.meta.glob<CostumeData>("./costumes/*.ts", { import: "default" });

export const costumeLoader = (name: CostumeName) => loaders[`./costumes/${name}.ts`];

export const isUpsideDown = (name: CostumeName | null) =>
  name !== null && (COSTUMES[name] as CostumeDef).upsideDown === true;
