import type { GameChoice, WeaponId } from "./types";

export const DUNGEONS = [
  {
    name: "Vegetable Forest",
    short: "FOREST",
    floor: "#183d2c",
    floorAlt: "#1f4a34",
    wall: "#376846",
    edge: "#7bbb55",
    accent: "#b9f36b",
    fog: "rgba(87, 176, 91, .12)",
    boss: "Burger Baron",
  },
  {
    name: "Garden Ruins",
    short: "RUINS",
    floor: "#433d36",
    floorAlt: "#50483e",
    wall: "#71664f",
    edge: "#c6b26a",
    accent: "#f2d77b",
    fog: "rgba(218, 184, 102, .1)",
    boss: "Cheese Golem",
  },
  {
    name: "Greenhouse Caverns",
    short: "CAVERNS",
    floor: "#163b43",
    floorAlt: "#194a50",
    wall: "#296a68",
    edge: "#5ed1ae",
    accent: "#7ff6d0",
    fog: "rgba(71, 220, 190, .1)",
    boss: "Soda Serpent",
  },
  {
    name: "Nature Temple",
    short: "TEMPLE",
    floor: "#3a3044",
    floorAlt: "#483851",
    wall: "#745580",
    edge: "#cc8ed7",
    accent: "#f2a8e8",
    fog: "rgba(211, 120, 210, .1)",
    boss: "Candy Slime King",
  },
  {
    name: "Junkfood Castle",
    short: "CASTLE",
    floor: "#291e2a",
    floorAlt: "#352436",
    wall: "#5b3544",
    edge: "#d74b57",
    accent: "#ff7566",
    fog: "rgba(230, 55, 75, .12)",
    boss: "Junkfood King",
  },
] as const;

export const HEALTH_NOTES = [
  "Eat vegetables every day. A colourful plate helps your body thrive.",
  "Drink enough water. Small sips throughout the day keep you sharp.",
  "Limit sugary drinks. Water is the true adventurer's potion.",
  "Exercise regularly. Even a short daily walk builds lasting strength.",
  "Healthy food gives your body steady energy for every challenge.",
  "Eat balanced meals. Variety is a powerful kind of armour.",
  "Fruits and vegetables help support your immune system.",
] as const;

export const WEAPONS: Record<WeaponId, { name: string; icon: string; description: string }> = {
  fists: { name: "Garden Fists", icon: "F", description: "A quick three-hit combo." },
  carrot: { name: "Carrot Sword", icon: "C", description: "Wide, dependable slashes." },
  broccoli: { name: "Broccoli Hammer", icon: "B", description: "Slow impact with a shockwave." },
  corn: { name: "Corn Spear", icon: "S", description: "Long reach and piercing thrusts." },
  garlic: { name: "Garlic Boomerang", icon: "G", description: "Returns through every target." },
  pea: { name: "Pea Shooter", icon: "P", description: "Rapid garden-grown projectiles." },
};

export const RARITIES = ["Common", "Rare", "Epic", "Legendary", "Mythic"] as const;
export const RARITY_COLORS = ["#dce6d5", "#60d9ff", "#c886ff", "#ffbd3f", "#ff5e89"];

const UPGRADES: GameChoice[] = [
  { id: "damage", name: "Root Strength", description: "+18% attack damage", kind: "buff", rarity: "Common", icon: "DMG" },
  { id: "speed", name: "Quick Sprout", description: "+12% movement speed", kind: "buff", rarity: "Common", icon: "SPD" },
  { id: "attackSpeed", name: "Rapid Harvest", description: "+16% attack speed", kind: "buff", rarity: "Rare", icon: "HST" },
  { id: "crit", name: "Sharp Leaves", description: "+8% critical chance", kind: "buff", rarity: "Rare", icon: "CRT" },
  { id: "maxHealth", name: "Hearty Core", description: "+25 maximum health and heal 25", kind: "heal", rarity: "Rare", icon: "HP+" },
  { id: "heal", name: "Fresh Salad", description: "Restore 45% of maximum health", kind: "heal", rarity: "Common", icon: "HEAL" },
  { id: "dash", name: "Minty Reflex", description: "Dash recharges 18% faster", kind: "buff", rarity: "Epic", icon: "DSH" },
  { id: "lifesteal", name: "Beet Vitality", description: "+3% life steal", kind: "buff", rarity: "Epic", icon: "VAMP" },
  { id: "luck", name: "Lucky Clover", description: "Better drops and rarities", kind: "buff", rarity: "Rare", icon: "LUCK" },
  { id: "broccoli", name: "Broccoli Hammer", description: "Crushing blows create shockwaves", kind: "weapon", rarity: "Epic", icon: "BRO" },
  { id: "corn", name: "Corn Spear", description: "Long, piercing golden thrusts", kind: "weapon", rarity: "Rare", icon: "CRN" },
  { id: "garlic", name: "Garlic Boomerang", description: "A pungent returning projectile", kind: "weapon", rarity: "Legendary", icon: "GAR" },
  { id: "pea", name: "Pea Shooter", description: "Fast seeds from a safe distance", kind: "weapon", rarity: "Epic", icon: "PEA" },
];

export function getUpgradeChoices(random: () => number, luck: number): GameChoice[] {
  const pool = [...UPGRADES];
  const result: GameChoice[] = [];
  while (result.length < 3 && pool.length) {
    const index = Math.floor(random() * pool.length);
    const selected = { ...pool.splice(index, 1)[0] };
    if (selected.kind === "weapon") {
      const roll = random() + luck * 0.018;
      selected.rarity = roll > 1.08 ? "Mythic" : roll > 0.89 ? "Legendary" : roll > 0.65 ? "Epic" : roll > 0.35 ? "Rare" : "Common";
    }
    result.push(selected);
  }
  return result;
}

export function getShopChoices(random: () => number, dungeon: number): GameChoice[] {
  const choices = getUpgradeChoices(random, dungeon).map((choice, index) => ({
    ...choice,
    kind: "shop" as const,
    cost: 35 + dungeon * 15 + index * 8,
  }));
  choices[0] = {
    id: "shopHeal",
    name: "Garden Soup",
    description: "Restore 55% health",
    kind: "shop",
    rarity: "Common",
    icon: "SOUP",
    cost: 30 + dungeon * 8,
  };
  return choices;
}

/** Discarding a level-up hand grants a small consolation reward. */
export function getDiscardReward(random: () => number): { type: "xp" | "gold"; amount: number; label: string } {
  if (random() < 0.5) {
    const amount = 12 + Math.floor(random() * 10);
    return { type: "xp", amount, label: `+${amount} XP from focus` };
  }
  const amount = 18 + Math.floor(random() * 16);
  return { type: "gold", amount, label: `+${amount} gold from salvaging` };
}

/** Peaceful Apple Forest Training Grounds shown before Dungeon 1. */
export const TUTORIAL_THEME = {
  name: "Apple Forest Training Grounds",
  short: "TRAINING",
  floor: "#2f6a3a",
  floorAlt: "#3a7d45",
  wall: "#7d5a37",
  edge: "#b8d873",
  accent: "#fff2a8",
  fog: "rgba(180, 230, 120, .14)",
  boss: "",
} as const;

export const TUTORIAL_STEPS = [
  { id: "move", key: "WASD", text: "Move around the orchard." },
  { id: "dash", key: "SHIFT", text: "Dash to slip past danger." },
  { id: "attack", key: "LMB", text: "Strike with your attack." },
  { id: "swap", key: "Q", text: "Swap between carried weapons." },
  { id: "interact", key: "E", text: "Read signs in the world." },
] as const;

export const INTRO_SCENES: { theme: number; lines: string[]; duration: number }[] = [
  { theme: 0, duration: 8.5, lines: [
    "Long ago, the Healthy Kingdom lived in warmth and light.",
    "Five Healthy Crystals kept every garden green and every citizen strong.",
  ] },
  { theme: 3, duration: 7.5, lines: [
    "Then a shadow spread across the sky. The crystals began to scream with light.",
    "A cold wind tore through the orchards, and the people ran in fear.",
  ] },
  { theme: 4, duration: 8.5, lines: [
    "The heavens split. Rains of salted fries and burger-meteors crushed the villages.",
    "Where the storms passed, the green turned grey and brittle.",
  ] },
  { theme: 4, duration: 9, lines: [
    "The Junkfood King marched with his greasy army and seized every crystal.",
    "With a laugh that shook the hills, he vanished into his dark castle.",
  ] },
  { theme: 0, duration: 10, lines: [
    "Without the crystals, the kingdom cannot survive.",
    "Only one guardian still stands. You are Vegie Knight.",
    "Recover the five crystals. Defeat the Junkfood King. Restore balance.",
  ] },
];

export const RANDOM_NAMES = [
  "Carrot Blade", "Sprout", "Pip the Brave", "Leafheart", "Tater Tot Slayer",
  "Basil", "Sir Romaine", "Miso", "Kale Storm", "Gherkin", "Wasabi", "Dill",
  "Turnip Tide", "Pepper", "Endive", "Scallion Scout", "Nori", "Cress",
];

export const DIFFICULTIES = [
  { id: "garden", name: "Garden", detail: "A gentle harvest. Recommended for first sprouts.", scale: 1 },
  { id: "spicy", name: "Spicy", detail: "Sharper foes, richer rewards.", scale: 1.35 },
] as const;
export type DifficultyId = typeof DIFFICULTIES[number]["id"];

export const SHOP_MERCHANTS = ["Broccoli Merchant", "Tomato Shopkeeper", "Garlic Trader", "Carrot Peddler", "Pea Hawker"] as const;

export const HEALTH_NOTES_EXTRA = [
  "A rainbow of vegetables gives a rainbow of nutrients.",
  "Whole grains keep your energy steady through long adventures.",
  "Protein from beans, nuts and eggs helps muscles recover.",
  "Sleep is when your body repairs and remembers what you learned.",
  "Stretching every hour keeps joints happy during long quests.",
  "Fresh fruit makes a sweet treat without the sugar crash.",
  "Portion balance matters: half the plate in veg is a great start.",
  "Sunlight and movement together lift mood and bones alike.",
] as const;

export interface Quiz { q: string; options: string[]; correct: number; }
export const QUIZ_BANK: Quiz[] = [
  { q: "Which food group should fill half your plate?", options: ["Candy", "Vegetables & fruit", "Soda", "Chips"], correct: 1 },
  { q: "What keeps you hydrated best?", options: ["Water", "Energy drinks", "Soda", "Milkshake"], correct: 0 },
  { q: "A balanced meal includes how many food groups?", options: ["One", "Two", "Several", "None"], correct: 2 },
  { q: "Which is a healthy snack?", options: ["Apple slices", "Fried candy", "Soda", "Cake only"], correct: 0 },
  { q: "Why eat colourful vegetables?", options: ["They look nice", "Different colours = different nutrients", "They are sour", "No reason"], correct: 1 },
  { q: "How often should you move during the day?", options: ["Never", "Only on weekends", "Regularly", "Once a year"], correct: 2 },
  { q: "Which drink has the most added sugar?", options: ["Water", "Plain milk", "Soda", "Herbal tea"], correct: 2 },
  { q: "Breakfast helps you by...", options: ["Making you sleepy", "Giving steady morning energy", "Nothing", "Replacing sleep"], correct: 1 },
];

export interface WeaponSkill { key: string; name: string; cd: number; desc: string; fx: string; }
export const WEAPON_SKILLS: Record<WeaponId, WeaponSkill[]> = {
  fists: [
    { key: "R", name: "Flurry", cd: 5, desc: "Four rapid jab hits in a cone.", fx: "flurry" },
    { key: "F", name: "Uppercut", cd: 7, desc: "Launch foes skyward with a big knockback.", fx: "uppercut" },
  ],
  carrot: [
    { key: "R", name: "Carrot Dash", cd: 5, desc: "Dash-slash through everything ahead.", fx: "dashslash" },
    { key: "F", name: "Root Guard", cd: 8, desc: "Brief invulnerability and a small heal.", fx: "guard" },
  ],
  broccoli: [
    { key: "R", name: "Shockwave", cd: 6, desc: "Expanding ring that strikes nearby foes.", fx: "shockwave" },
    { key: "F", name: "Ground Slam", cd: 8, desc: "Heavy overhead smash with huge knockback.", fx: "slam" },
  ],
  corn: [
    { key: "R", name: "Pierce Lunge", cd: 5, desc: "Lunge forward skewering a line of foes.", fx: "lunge" },
    { key: "F", name: "Husk Shield", cd: 9, desc: "Wrap yourself in protective husk.", fx: "shield" },
  ],
  garlic: [
    { key: "R", name: "Recall", cd: 6, desc: "Yank nearby enemies inward and sting them.", fx: "recall" },
    { key: "F", name: "Garlic Cloud", cd: 7, desc: "Pungent cloud that burns foes around you.", fx: "cloud" },
  ],
  pea: [
    { key: "R", name: "Seed Burst", cd: 5, desc: "Fan five fast seeds outward.", fx: "burst" },
    { key: "F", name: "Vine Snare", cd: 7, desc: "Burst of thorns that damages a ring.", fx: "snare" },
  ],
};