import type { DifficultyId } from "./data";

export type WeaponId = "fists" | "carrot" | "broccoli" | "corn" | "garlic" | "pea";

export type ModalState =
  | { type: "level"; title: string; subtitle: string; choices: GameChoice[] }
  | { type: "shop"; title: string; subtitle: string; choices: GameChoice[]; merchant: string; refreshes: number; sold: number[]; refreshCost: number }
  | { type: "note"; title: string; message: string; portrait: "celery" | "knight" }
  | { type: "chest"; rarity: "Wooden" | "Golden" | "Crystal"; kind: "gold" | "card"; amount?: number; choice?: GameChoice }
  | { type: "quiz"; question: string; options: string[]; correct: number; answered: boolean; picked: number }
  | null;

export interface GameChoice {
  id: string; name: string; description: string;
  kind: "buff" | "heal" | "weapon" | "shop";
  rarity: "Common" | "Rare" | "Epic" | "Legendary" | "Mythic";
  cost?: number; icon: string;
}

export interface MapCell { x: number; y: number; state: "hidden" | "known" | "explored" | "current" | "boss"; doors: { n: boolean; s: boolean; e: boolean; w: boolean }; type?: string; }
export interface MapData { cols: number; rows: number; cells: MapCell[]; }

export interface SkillState { key: string; name: string; cd: number; max: number; }

export interface HudState {
  health: number; maxHealth: number; xp: number; xpNext: number; level: number;
  gold: number; crystals: number; dungeon: number; dungeonName: string;
  weapon: string; weaponRarity: string;
  weapons: { id: WeaponId; rarity: string }[]; activeSlot: number;
  score: number; combo: number; dashReady: number;
  room: number; roomTotal: number; roomType: string; enemies: number;
  buffs: { name: string; count: number }[]; interaction: string | null;
  tutorial: string | null; tutorialKey: string | null; levelUpFx: number;
  phase: "tutorial" | "dungeon"; map: MapData | null; music: string; skills: SkillState[];
}

export interface RunSave {
  version: 3; seed: number; dungeon: number; room: number;
  level: number; xp: number; xpNext: number; health: number; maxHealth: number;
  gold: number; crystals: number; score: number; elapsed: number;
  weapon: WeaponId; weaponRarity: number;
  weapons: WeaponId[]; weaponRarities: number[]; activeSlot: number;
  difficulty: DifficultyId; tutorialDone: boolean;
  explored?: number[]; usedAltars?: number[];
  stats: Record<string, number>; buffs: string[]; savedAt: number;
}

export interface RunResult {
  victory: boolean; score: number; elapsed: number; dungeon: number;
  level: number; crystals: number; enemiesDefeated: number; difficulty: DifficultyId;
}

export interface LeaderboardEntry extends RunResult { id: string; name: string; date: number; }

export interface GameSettings {
  music: number; sound: number; screenShake: boolean; reducedMotion: boolean;
  highContrast: boolean; playerName: string; difficulty: DifficultyId;
}

export interface GameHandle {
  choose: (id: string) => void; discard: () => void; closeNote: () => void;
  restart: () => void; setPaused: (paused: boolean) => void;
  refreshShop: () => void; submitQuiz: (index: number) => void; claimChest: () => void;
}
