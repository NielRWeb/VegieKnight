import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { DIFFICULTIES, DUNGEONS, HEALTH_NOTES, HEALTH_NOTES_EXTRA, QUIZ_BANK, RARITIES, SHOP_MERCHANTS, TUTORIAL_STEPS, TUTORIAL_THEME, WEAPONS, WEAPON_SKILLS, getDiscardReward, getShopChoices, getUpgradeChoices } from "./data";
import type { GameChoice, GameHandle, GameSettings, HudState, MapData, ModalState, RunResult, RunSave, SkillState, WeaponId } from "./types";
import type { DifficultyId } from "./data";
import type { PixelAudio } from "./audio";
import { drawPlayerSprite, type PlayerPose } from "./playerSprite";
import { drawDoors, drawFloor, drawLandmarks, drawLighting, drawWalls, hazardDamageAt, makeRoomFeatures, paletteFor, type DoorState, type Feature } from "./tiles";

const WIDTH = 480, HEIGHT = 270;
const ROOM = { left: 28, right: 452, top: 35, bottom: 244 };
const TUTORIAL_SIGN = { x: 150, y: 150 };
const MERCH = { x: 240, y: 150 };
const ALTAR = { x: 240, y: 120 };
const DOOR_ZONE = { n: { x: 240, y: 32 }, s: { x: 240, y: 240 }, e: { x: 446, y: 139 }, w: { x: 34, y: 139 } } as const;
type Dir = "n" | "s" | "e" | "w";
const OPP: Record<Dir, Dir> = { n: "s", s: "n", e: "w", w: "e" };
const DELTA: Record<Dir, { dx: number; dy: number }> = { n: { dx: 0, dy: -1 }, s: { dx: 0, dy: 1 }, e: { dx: 1, dy: 0 }, w: { dx: -1, dy: 0 } };
const SPAWN_AT: Record<Dir | "start", { x: number; y: number }> = { n: { x: 240, y: 70 }, s: { x: 240, y: 206 }, e: { x: 404, y: 139 }, w: { x: 76, y: 139 }, start: { x: 76, y: 139 } };

type EnemyType = "slime" | "fry" | "pizza" | "bat" | "donut" | "hotdog" | "candy" | "spiderFry" | "patty" | "cheeseBlob" | "boss";
type RoomType = "Enemy room" | "Elite room" | "Treasure room" | "Healing room" | "Shop" | "Secret garden" | "Event room" | "Boss room" | "Start room" | "Training Grounds";

interface GraphRoom { id: number; gx: number; gy: number; type: RoomType; cleared: boolean; altarUsed: boolean; doors: Partial<Record<Dir, number>>; }
interface DungeonGraph { cols: number; rows: number; rooms: GraphRoom[]; byCell: Map<number, number>; start: number; boss: number; }

interface TrailGhost { x: number; y: number; life: number; facingLeft: boolean; vertical: -1 | 0 | 1; }
interface Player {
  x: number; y: number; vx: number; vy: number; radius: number;
  health: number; maxHealth: number; level: number; xp: number; xpNext: number;
  gold: number; crystals: number; score: number;
  weapon: WeaponId; rarity: number; weapons: WeaponId[]; weaponRarities: number[]; activeSlot: number;
  attackCooldown: number; attackAnim: number; dashCooldown: number; dashTime: number; invulnerable: number;
  facing: number; combo: number; comboTimer: number; hurt: number; stats: Record<string, number>; buffs: string[];
  pose: PlayerPose; poseTime: number; frame: number; vertical: -1 | 0 | 1; footstep: number; wasDashing: boolean; trail: TrailGhost[];
  victoryTime: number; interactTime: number; levelUpTime: number; crystalTime: number; swapFlash: number;
}
interface Enemy {
  id: number; type: EnemyType; label: string; x: number; y: number; vx: number; vy: number; radius: number;
  health: number; maxHealth: number; speed: number; damage: number; attackCooldown: number; flash: number;
  elite: boolean; boss: boolean; phase: number; seed: number; dying: number; dead: boolean; telegraph: number; anim: number; aiState: number; aiTimer: number; invulnerable: number;
}
interface Projectile { x: number; y: number; vx: number; vy: number; radius: number; damage: number; life: number; friendly: boolean; color: string; pierce: number; boomerang: boolean; age: number; hitIds: Set<number>; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; gravity: number; text?: string; ring?: number; }
interface Pickup { type: "gold" | "heal" | "chest" | "crystal"; rarity?: "Wooden" | "Golden" | "Crystal"; x: number; y: number; value: number; age: number; vx: number; vy: number; groundY: number; grounded: boolean; }
interface InputState { keys: Set<string>; pointerX: number; pointerY: number; pointerDown: boolean; dashPressed: boolean; interactPressed: boolean; swapPressed: boolean; touchX: number; touchY: number; }

interface Engine {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  player: Player; enemies: Enemy[]; projectiles: Projectile[]; particles: Particle[]; pickups: Pickup[];
  input: InputState; random: () => number; seed: number;
  dungeon: number; room: number; roomType: RoomType; roomCleared: boolean; roomAge: number;
  elapsed: number; kills: number; paused: boolean; ended: boolean; modal: ModalState; currentChoices: GameChoice[];
  noteIndex: number; noteRead: boolean; notePresent: boolean;
  shake: number; hitStop: number; transition: number; lastTime: number; hudClock: number; attackSerial: number;
  phase: "tutorial" | "dungeon"; tutorialFlags: Record<string, boolean>; tutorialPrompt: string; tutorialKey: string;
  levelUpFx: number; difficultyScale: number; difficulty: DifficultyId; weather: number; features: Feature[];
  graph: DungeonGraph; current: number; explored: Set<number>; entryDir: Dir | "start"; slowmo: number; music: string;
  skillCd: number[]; usedAltars: Set<number>;
  shopRefreshes: number; shopSold: number[]; shopChoices: GameChoice[]; merchant: string;
}

interface Props {
  settings: GameSettings; audio: PixelAudio; initialSave: RunSave | null; startInTutorial: boolean;
  onHud: (hud: HudState) => void; onModal: (modal: ModalState) => void; onSave: (save: RunSave) => void;
  onRunEnd: (result: RunResult) => void; onPauseChange: (paused: boolean) => void; onDungeonChange: (dungeon: number) => void;
}
function mulberry32(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; }; }
function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }
function distance(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.hypot(a.x - b.x, a.y - b.y); }
function angleDelta(a: number, b: number) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }

const POSE_FPS: Record<PlayerPose, number> = { idle: 5, walk: 11, attack: 16, dash: 16, hurt: 14, death: 10, victory: 8, interact: 8, levelup: 8, crystal: 8 };
const POSE_FRAMES: Record<PlayerPose, number> = { idle: 4, walk: 6, attack: 4, dash: 2, hurt: 4, death: 8, victory: 4, interact: 4, levelup: 4, crystal: 4 };
const POSE_DURATION: Partial<Record<PlayerPose, number>> = { attack: 0.26, hurt: 0.28, death: 1.1, interact: 0.7 };

function genGraph(seed: number, dungeon: number): DungeonGraph {
  const rng = mulberry32(seed * 131 + dungeon * 9777 + 17);
  const cols = 4, rows = 3; const cellId = (x: number, y: number) => y * cols + x;
  const visited = new Set<number>(); const edges = new Map<number, Set<Dir>>();
  const addEdge = (a: number, d: Dir, b: number) => { if (!edges.has(a)) edges.set(a, new Set()); if (!edges.has(b)) edges.set(b, new Set()); edges.get(a)!.add(d); edges.get(b)!.add(OPP[d]); };
  const target = 9 + Math.floor(rng() * 3);
  const sx = Math.floor(rng() * cols), sy = Math.floor(rng() * rows);
  const stack: [number, number][] = [[sx, sy]]; visited.add(cellId(sx, sy));
  while (stack.length && visited.size < target) {
    const [cx, cy] = stack[stack.length - 1]; const opts: [Dir, number, number][] = [];
    (Object.keys(DELTA) as Dir[]).forEach((d) => { const nx = cx + DELTA[d].dx, ny = cy + DELTA[d].dy; if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited.has(cellId(nx, ny))) opts.push([d, nx, ny]); });
    if (!opts.length) { stack.pop(); continue; }
    const [d, nx, ny] = opts[Math.floor(rng() * opts.length)]; visited.add(cellId(nx, ny)); addEdge(cellId(cx, cy), d, cellId(nx, ny)); stack.push([nx, ny]);
  }
  const list = [...visited];
  for (let k = 0; k < 2; k += 1) { const a = list[Math.floor(rng() * list.length)]; const ax = a % cols, ay = (a / cols) | 0; (Object.keys(DELTA) as Dir[]).forEach((d) => { const nx = ax + DELTA[d].dx, ny = ay + DELTA[d].dy; const b = cellId(nx, ny); if (visited.has(b) && !edges.get(a)?.has(d) && rng() < 0.5) addEdge(a, d, b); }); }
  const start = cellId(sx, sy); const dist = new Map<number, number>([[start, 0]]); const q = [start]; let boss = start, best = 0;
  while (q.length) { const c = q.shift()!; for (const d of edges.get(c) ?? []) { const nx = (c % cols) + DELTA[d].dx, ny = ((c / cols) | 0) + DELTA[d].dy; const n = cellId(nx, ny); if (!dist.has(n)) { const nd = dist.get(c)! + 1; dist.set(n, nd); q.push(n); if (nd > best) { best = nd; boss = n; } } } }
  const rooms: GraphRoom[] = []; const byCell = new Map<number, number>();
  const specials: RoomType[] = ["Elite room", "Treasure room", "Healing room", "Shop", "Secret garden", "Event room"];
  const pool = list.filter((c) => c !== start && c !== boss);
  for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const typeOf = new Map<number, RoomType>(); typeOf.set(start, "Start room"); typeOf.set(boss, "Boss room");
  pool.forEach((c, i) => typeOf.set(c, i < specials.length ? specials[i] : "Enemy room"));
  list.forEach((c) => { const id = rooms.length; byCell.set(c, id); const doors: Record<string, number> = {}; (edges.get(c) ?? new Set()).forEach((d) => { const nx = (c % cols) + DELTA[d].dx, ny = ((c / cols) | 0) + DELTA[d].dy; doors[`_${d}`] = cellId(nx, ny); }); rooms.push({ id, gx: c % cols, gy: (c / cols) | 0, type: typeOf.get(c)!, cleared: false, altarUsed: false, doors: doors as unknown as Partial<Record<Dir, number>> }); });
  for (const r of rooms) { const fixed: Partial<Record<Dir, number>> = {}; (Object.keys(DELTA) as Dir[]).forEach((d) => { const cv = (r.doors as Record<string, number>)[`_${d}`]; if (cv !== undefined) fixed[d] = byCell.get(cv)!; }); r.doors = fixed; }
  return { cols, rows, rooms, byCell, start: byCell.get(start)!, boss: byCell.get(boss)! };
}

function nodeOf(engine: Engine, id = engine.current) { return engine.graph.rooms[id]; }
function isCombat(t: RoomType) { return t === "Enemy room" || t === "Elite room" || t === "Boss room" || t === "Start room"; }

function buildMap(engine: Engine): MapData | null {
  if (engine.phase !== "dungeon") return null;
  const g = engine.graph; const cells: MapData["cells"] = []; const seen = new Set<number>();
  const stateFor = (id: number): MapData["cells"][number]["state"] => { if (id === engine.current) return "current"; if (engine.explored.has(id)) return g.rooms[id].type === "Boss room" ? "boss" : "explored"; return "known"; };
  const pushCell = (id: number) => { if (seen.has(id)) return; seen.add(id); const r = g.rooms[id]; const doors = { n: false, s: false, e: false, w: false }; (Object.keys(DELTA) as Dir[]).forEach((d) => { const nb = r.doors[d]; if (nb !== undefined && (engine.explored.has(id) || engine.explored.has(nb))) doors[d] = true; }); cells.push({ x: r.gx, y: r.gy, state: stateFor(id), doors, type: r.type }); };
  for (const id of engine.explored) pushCell(id);
  for (const id of engine.explored) for (const d of Object.keys(DELTA) as Dir[]) { const nb = g.rooms[id].doors[d]; if (nb !== undefined && !engine.explored.has(nb)) pushCell(nb); }
  return { cols: g.cols, rows: g.rows, cells };
}

function createPlayer(save: RunSave | null): Player {
  const stats = save?.stats ?? { damage: 1, speed: 1, attackSpeed: 1, crit: 0.05, dash: 1, lifesteal: 0, luck: 0 };
  const weapons = save?.weapons?.length ? [...save.weapons] : ["carrot" as WeaponId];
  const weaponRarities = save?.weaponRarities?.length ? [...save.weaponRarities] : [1];
  const activeSlot = save?.activeSlot ?? 0;
  return { x: 90, y: HEIGHT / 2, vx: 0, vy: 0, radius: 7, health: save?.health ?? 100, maxHealth: save?.maxHealth ?? 100, level: save?.level ?? 1, xp: save?.xp ?? 0, xpNext: save?.xpNext ?? 42, gold: save?.gold ?? 0, crystals: save?.crystals ?? 0, score: save?.score ?? 0, weapon: weapons[activeSlot] ?? "carrot", rarity: weaponRarities[activeSlot] ?? 1, weapons, weaponRarities, activeSlot, attackCooldown: 0, attackAnim: 0, dashCooldown: 0, dashTime: 0, invulnerable: 0, facing: 0, combo: 0, comboTimer: 0, hurt: 0, stats, buffs: save?.buffs ?? [], pose: "idle", poseTime: 0, frame: 0, vertical: 0, footstep: 0, wasDashing: false, trail: [], victoryTime: 0, interactTime: 0, levelUpTime: 0, crystalTime: 0, swapFlash: 0 };
}

function stackedBuffs(buffs: string[]): { name: string; count: number }[] {
  const m = new Map<string, number>(); for (const b of buffs) m.set(b, (m.get(b) ?? 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).slice(-6);
}

function buildHud(engine: Engine): HudState {
  const p = engine.player; const themeName = engine.phase === "tutorial" ? TUTORIAL_THEME.name : DUNGEONS[engine.dungeon].name;
  const skills: SkillState[] = (WEAPON_SKILLS[p.weapon] ?? []).map((sk, i) => ({ key: sk.key, name: sk.name, cd: engine.skillCd[i] ?? 0, max: sk.cd }));
  let interaction: string | null = null;
  if (engine.phase === "dungeon") {
    if (engine.notePresent && !engine.noteRead && distance(p, { x: 112, y: 62 }) < 28) interaction = "E  Read healthy habit";
    else if (engine.roomType === "Shop" && distance(p, MERCH) < 42) interaction = "E  Talk to merchant";
    else if (engine.roomType === "Event room" && !nodeOf(engine).altarUsed && distance(p, ALTAR) < 42) interaction = "E  Pray at the altar";
  }
  return { health: Math.max(0, p.health), maxHealth: p.maxHealth, xp: p.xp, xpNext: p.xpNext, level: p.level, gold: p.gold, crystals: p.crystals, dungeon: engine.phase === "tutorial" ? 0 : engine.dungeon + 1, dungeonName: themeName, weapon: WEAPONS[p.weapon].name, weaponRarity: RARITIES[p.rarity], weapons: p.weapons.map((id, i) => ({ id, rarity: RARITIES[p.weaponRarities[i] ?? 0] })), activeSlot: p.activeSlot, score: p.score, combo: p.combo, dashReady: 1 - clamp(p.dashCooldown / (1.15 / p.stats.dash), 0, 1), room: engine.phase === "tutorial" ? 0 : engine.current + 1, roomTotal: engine.phase === "tutorial" ? 1 : engine.graph.rooms.length, roomType: engine.roomType, enemies: engine.enemies.filter((e) => !e.dead).length, buffs: stackedBuffs(p.buffs), interaction, tutorial: engine.phase === "tutorial" ? engine.tutorialPrompt : null, tutorialKey: engine.phase === "tutorial" ? engine.tutorialKey : null, levelUpFx: engine.levelUpFx, phase: engine.phase, map: buildMap(engine), music: engine.music, skills };
}

function makeSave(engine: Engine): RunSave {
  const p = engine.player;
  return { version: 3, seed: engine.seed, dungeon: engine.dungeon, room: engine.current, level: p.level, xp: p.xp, xpNext: p.xpNext, health: p.health, maxHealth: p.maxHealth, gold: p.gold, crystals: p.crystals, score: p.score, elapsed: engine.elapsed, weapon: p.weapon, weaponRarity: p.rarity, weapons: [...p.weapons], weaponRarities: [...p.weaponRarities], activeSlot: p.activeSlot, difficulty: engine.difficulty, tutorialDone: engine.phase === "dungeon", explored: [...engine.explored], usedAltars: [...engine.usedAltars], stats: { ...p.stats }, buffs: [...p.buffs], savedAt: Date.now() };
}

const ENEMY_CFG: Record<EnemyType, { label: string; hp: number; speed: number; damage: number; radius: number }> = {
  slime: { label: "Burger Slime", hp: 28, speed: 30, damage: 9, radius: 8 },
  fry: { label: "Fry Goblin", hp: 22, speed: 42, damage: 8, radius: 7 },
  pizza: { label: "Pizza Beast", hp: 44, speed: 17, damage: 12, radius: 9 },
  bat: { label: "Soda Bat", hp: 20, speed: 50, damage: 7, radius: 6 },
  donut: { label: "Donut Ghost", hp: 32, speed: 24, damage: 10, radius: 8 },
  hotdog: { label: "Hotdog Raider", hp: 60, speed: 22, damage: 15, radius: 10 },
  candy: { label: "Candy Slime", hp: 30, speed: 32, damage: 9, radius: 8 },
  spiderFry: { label: "Spider Fries", hp: 26, speed: 46, damage: 9, radius: 9 },
  patty: { label: "Greasy Patty", hp: 70, speed: 16, damage: 16, radius: 11 },
  cheeseBlob: { label: "Cheese Blob", hp: 40, speed: 18, damage: 11, radius: 10 },
  boss: { label: "BOSS", hp: 390, speed: 22, damage: 15, radius: 18 },
};

function spawnEnemy(engine: Engine, type: EnemyType, x: number, y: number, elite = false, boss = false) {
  const scale = engine.difficultyScale; const difficulty = (1 + engine.dungeon * 0.34) * scale;
  const base = type === "boss" ? { ...ENEMY_CFG.boss, label: DUNGEONS[engine.dungeon].boss, hp: 420 + engine.dungeon * 180, speed: 20 + engine.dungeon * 2, damage: 15 + engine.dungeon * 2 } : ENEMY_CFG[type];
  const es = elite ? 1.85 : 1;
  engine.enemies.push({ id: ++engine.attackSerial, type, label: base.label, x, y, vx: 0, vy: 0, radius: base.radius * (elite ? 1.15 : 1), health: base.hp * difficulty * es, maxHealth: base.hp * difficulty * es, speed: base.speed * (1 + engine.dungeon * 0.03), damage: base.damage * difficulty, attackCooldown: 0.6 + engine.random(), flash: 0, elite, boss, phase: 1, seed: engine.random() * Math.PI * 2, dying: 0, dead: false, telegraph: 0, anim: engine.random() * 6, aiState: 0, aiTimer: 0.4 + engine.random(), invulnerable: 0 });
}

function randomEnemyType(engine: Engine, i: number): EnemyType {
  const u: EnemyType[] = ["slime", "fry"];
  if (engine.dungeon >= 0) u.push("patty");
  if (engine.dungeon >= 1) u.push("pizza", "bat", "spiderFry");
  if (engine.dungeon >= 2) u.push("donut", "hotdog", "cheeseBlob");
  if (engine.dungeon >= 3) u.push("candy");
  return u[(Math.floor(engine.random() * u.length) + i) % u.length];
}

function burst(engine: Engine, x: number, y: number, color: string, count: number, force = 55, gravity = 25) { const avail = Math.max(0, 360 - engine.particles.length); for (let i = 0; i < Math.min(count, avail); i += 1) { const a = engine.random() * Math.PI * 2; const s = force * (0.35 + engine.random() * 0.8); engine.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22 + engine.random() * 0.25, maxLife: 0.5, color, size: 1 + Math.floor(engine.random() * 3), gravity }); } }
function dustPuff(engine: Engine, x: number, y: number, n = 3) { for (let i = 0; i < n; i += 1) engine.particles.push({ x: x + (engine.random() - 0.5) * 6, y, vx: (engine.random() - 0.5) * 22, vy: -engine.random() * 14, life: 0.3, maxLife: 0.3, color: "#cfe6b0", size: 2, gravity: 12 }); }
function setPose(p: Player, pose: PlayerPose) { if (p.pose === pose) return; p.pose = pose; p.poseTime = 0; p.frame = 0; }

function spawnCoin(engine: Engine, x: number, y: number, value: number) { const ox = clamp(x + (engine.random() - 0.5) * 14, ROOM.left + 8, ROOM.right - 8); const oy = clamp(y + (engine.random() - 0.5) * 8, ROOM.top + 12, ROOM.bottom - 10); engine.pickups.push({ type: "gold", x: ox, y: oy, value, age: 0, vx: (engine.random() - 0.5) * 36, vy: -42 - engine.random() * 26, groundY: clamp(oy + 4, ROOM.top + 12, ROOM.bottom - 8), grounded: false }); }

function openChest(engine: Engine, pk: Pickup, props: Props) {
  const luck = engine.player.stats.luck; const roll = engine.random() + luck * 0.04;
  const rarity: "Wooden" | "Golden" | "Crystal" = roll > 0.9 ? "Crystal" : roll > 0.6 ? "Golden" : "Wooden";
  const mult = rarity === "Crystal" ? 2.4 : rarity === "Golden" ? 1.5 : 1;
  const kind: "gold" | "card" = engine.random() < 0.5 ? "gold" : "card";
  props.audio.sfx("chest"); burst(engine, pk.x, pk.y, rarity === "Crystal" ? "#7ff6d0" : rarity === "Golden" ? "#ffd35a" : "#d8b24a", 22, 70);
  if (kind === "gold") { const amount = Math.round((35 + engine.dungeon * 14 + engine.random() * 20) * mult); engine.modal = { type: "chest", rarity, kind, amount }; }
  else { const choice = getUpgradeChoices(engine.random, luck)[0]; engine.currentChoices = [choice]; engine.modal = { type: "chest", rarity, kind: "card", choice }; }
  engine.paused = true; props.onModal(engine.modal);
}

function openShop(engine: Engine, props: Props) {
  engine.merchant = SHOP_MERCHANTS[engine.dungeon] ?? "Turnip Trader";
  engine.shopRefreshes = 3; engine.shopSold = []; engine.shopChoices = getShopChoices(engine.random, engine.dungeon);
  engine.currentChoices = engine.shopChoices;
  engine.modal = { type: "shop", title: engine.merchant, subtitle: "Fresh stock. Fair prices. No refunds after biting.", choices: engine.shopChoices, merchant: engine.merchant, refreshes: engine.shopRefreshes, sold: [...engine.shopSold], refreshCost: 20 + engine.dungeon * 6 };
  engine.paused = true; props.audio.sfx("merchant"); props.onModal(engine.modal);
}

function openQuiz(engine: Engine, props: Props) {
  const q = QUIZ_BANK[Math.floor(engine.random() * QUIZ_BANK.length)];
  engine.modal = { type: "quiz", question: q.q, options: q.options, correct: q.correct, answered: false, picked: -1 };
  engine.paused = true; props.audio.sfx("ui"); props.onModal(engine.modal);
}

function enterRoom(engine: Engine, id: number, props: Props) {
  engine.current = id; engine.room = id; engine.explored.add(id);
  const node = nodeOf(engine, id); engine.roomType = node.type; engine.roomCleared = node.cleared; engine.roomAge = 0; engine.transition = 1; engine.noteRead = false;
  engine.enemies = []; engine.projectiles = []; engine.pickups = [];
  engine.features = makeRoomFeatures(engine.dungeon, false, id + engine.dungeon * 100, engine.seed, node.type);
  engine.music = node.type === "Boss room" ? "boss" : `d${engine.dungeon}`;
  const sp = SPAWN_AT[engine.entryDir]; engine.player.x = sp.x; engine.player.y = sp.y;
  if (!node.cleared) {
    if (node.type === "Boss room") spawnEnemy(engine, "boss", 320, 139, true, true);
    else if (node.type === "Enemy room" || node.type === "Elite room" || node.type === "Start room") {
      const eliteRoom = node.type === "Elite room"; const weak = node.type === "Start room";
      const count = weak ? 2 : eliteRoom ? 3 + engine.dungeon : 4 + engine.dungeon + Math.floor(engine.random() * 3);
      for (let i = 0; i < count; i += 1) spawnEnemy(engine, randomEnemyType(engine, i), 110 + engine.random() * 280, 70 + engine.random() * 134, eliteRoom && i === 0);
      if (engine.random() < 0.6) { engine.notePresent = true; const bank: readonly string[] = engine.random() < 0.5 ? HEALTH_NOTES : HEALTH_NOTES_EXTRA; engine.noteIndex = Math.floor(engine.random() * bank.length); (engine as Engine & { noteBank?: readonly string[] }).noteBank = bank; } else engine.notePresent = false;
    } else if (node.type === "Treasure room") { const r = engine.random(); engine.pickups.push({ type: "chest", rarity: r > 0.85 ? "Crystal" : r > 0.5 ? "Golden" : "Wooden", x: 240, y: 135, value: 0, age: 0, vx: 0, vy: 0, groundY: 135, grounded: true }); node.cleared = true; }
    else if (node.type === "Healing room") { engine.pickups.push({ type: "heal", x: 240, y: 135, value: 55, age: 0, vx: 0, vy: 0, groundY: 135, grounded: true }); node.cleared = true; }
    else if (node.type === "Secret garden") { const r = engine.random(); engine.pickups.push({ type: "chest", rarity: r > 0.7 ? "Golden" : "Wooden", x: 360, y: 90, value: 0, age: 0, vx: 0, vy: 0, groundY: 90, grounded: true }); node.cleared = true; }
    else if (node.type === "Event room") { /* quiz opens on interact, not on entry */ }
    else if (node.type === "Shop") node.cleared = true;
  } else { engine.notePresent = false; }
  engine.roomCleared = node.cleared;
  props.onSave(makeSave(engine)); props.onHud(buildHud(engine));
}

function startTutorialRoom(engine: Engine, props: Props) { engine.enemies = []; engine.projectiles = []; engine.pickups = []; engine.roomCleared = false; engine.roomAge = 0; engine.transition = 1; engine.notePresent = false; engine.roomType = "Training Grounds"; engine.features = makeRoomFeatures(0, true, 0, engine.seed, "Training Grounds"); engine.player.x = 70; engine.player.y = 139; engine.music = "tutorial"; updateTutorialPrompt(engine); props.onHud(buildHud(engine)); }
function bootstrap(engine: Engine, props: Props) { if (engine.phase === "tutorial") startTutorialRoom(engine, props); else enterRoom(engine, engine.current, props); }
function updateTutorialPrompt(engine: Engine) { const next = TUTORIAL_STEPS.find((s) => !engine.tutorialFlags[s.id]); if (next) { engine.tutorialPrompt = next.text; engine.tutorialKey = next.key; } else { engine.tutorialPrompt = "Ready? Step into the glowing portal."; engine.tutorialKey = "ENTER"; } }
function advanceTutorial(engine: Engine, props: Props) { props.audio.sfx("portal"); engine.phase = "dungeon"; engine.dungeon = 0; engine.graph = genGraph(engine.seed, 0); engine.explored = new Set([engine.graph.start]); engine.current = engine.graph.start; engine.entryDir = "start"; props.onDungeonChange(0); enterRoom(engine, engine.current, props); }
function goNextDungeon(engine: Engine, props: Props) { engine.dungeon = Math.min(4, engine.dungeon + 1); engine.graph = genGraph(engine.seed, engine.dungeon); engine.explored = new Set([engine.graph.start]); engine.current = engine.graph.start; engine.entryDir = "start"; props.onDungeonChange(engine.dungeon); enterRoom(engine, engine.current, props); }

function applyUpgrade(engine: Engine, id: string, audio: PixelAudio) {
  const p = engine.player;
  if (id === "damage") { p.stats.damage *= 1.18; p.buffs.push("Root strength"); }
  else if (id === "speed") { p.stats.speed *= 1.12; p.buffs.push("Quick sprout"); }
  else if (id === "attackSpeed") { p.stats.attackSpeed *= 1.16; p.buffs.push("Rapid harvest"); }
  else if (id === "crit") { p.stats.crit += 0.08; p.buffs.push("Sharp leaves"); }
  else if (id === "maxHealth") { p.maxHealth += 25; p.health = Math.min(p.maxHealth, p.health + 25); p.buffs.push("Hearty core"); }
  else if (id === "heal" || id === "shopHeal") p.health = Math.min(p.maxHealth, p.health + p.maxHealth * (id === "shopHeal" ? 0.55 : 0.45));
  else if (id === "dash") { p.stats.dash *= 1.18; p.buffs.push("Minty reflex"); }
  else if (id === "lifesteal") { p.stats.lifesteal += 0.03; p.buffs.push("Beet vitality"); }
  else if (id === "luck") { p.stats.luck += 1; p.buffs.push("Lucky clover"); }
  else if (id in WEAPONS) {
    const choice = engine.currentChoices.find((c) => c.id === id); const ri = RARITIES.indexOf(choice?.rarity ?? "Common");
    const ex = p.weapons.indexOf(id as WeaponId);
    if (ex >= 0) { p.weaponRarities[ex] = Math.max(p.weaponRarities[ex], ri); p.activeSlot = ex; }
    else if (p.weapons.length < 3) { p.weapons.push(id as WeaponId); p.weaponRarities.push(ri); p.activeSlot = p.weapons.length - 1; }
    else { p.weapons[p.activeSlot] = id as WeaponId; p.weaponRarities[p.activeSlot] = Math.max(p.weaponRarities[p.activeSlot], ri); }
    p.weapon = p.weapons[p.activeSlot]; p.rarity = p.weaponRarities[p.activeSlot] ?? 0; p.buffs.push(WEAPONS[p.weapon].name); p.swapFlash = 0.4;
  }
  audio.sfx(id === "heal" || id === "shopHeal" ? "coin" : "level");
}

function createEngine(canvas: HTMLCanvasElement, save: RunSave | null, startTutorial: boolean): Engine {
  const ctx = canvas.getContext("2d", { alpha: false }); if (!ctx) throw new Error("Canvas 2D is unavailable"); ctx.imageSmoothingEnabled = false;
  const seed = save?.seed ?? Math.floor(Math.random() * 2_000_000_000);
  const difficulty: DifficultyId = save?.difficulty ?? "garden"; const scale = DIFFICULTIES.find((d) => d.id === difficulty)?.scale ?? 1;
  const dungeon = clamp(save?.dungeon ?? 0, 0, 4);
  const phase: "tutorial" | "dungeon" = save ? (save.tutorialDone ? "dungeon" : "tutorial") : (startTutorial ? "tutorial" : "dungeon");
  const graph = genGraph(seed, dungeon); let current = graph.start; const explored = new Set<number>([graph.start]);
  if (save && save.explored?.length) { for (const id of save.explored) if (graph.rooms[id]) explored.add(id); if (graph.rooms[save.room]) current = save.room; explored.add(current); }
  const usedAltars = new Set<number>(save?.usedAltars ?? []); for (const id of usedAltars) if (graph.rooms[id]) graph.rooms[id].altarUsed = true;
  for (const id of explored) if (id !== current) graph.rooms[id].cleared = true;
  const music = phase === "tutorial" ? "tutorial" : (graph.rooms[current].type === "Boss room" ? "boss" : `d${dungeon}`);
  return { canvas, ctx, player: createPlayer(save), enemies: [], projectiles: [], particles: [], pickups: [], input: { keys: new Set(), pointerX: 360, pointerY: 135, pointerDown: false, dashPressed: false, interactPressed: false, swapPressed: false, touchX: 0, touchY: 0 }, random: mulberry32(seed + dungeon * 101 + current * 977), seed, dungeon, room: current, roomType: "Enemy room", roomCleared: false, roomAge: 0, elapsed: save?.elapsed ?? 0, kills: 0, paused: false, ended: false, modal: null, currentChoices: [], noteIndex: 0, noteRead: false, notePresent: false, shake: 0, hitStop: 0, transition: 1, lastTime: performance.now(), hudClock: 0, attackSerial: 0, phase, tutorialFlags: {}, tutorialPrompt: "", tutorialKey: "", levelUpFx: 0, difficultyScale: scale, difficulty, weather: 0, features: [], graph, current, explored, entryDir: "start", slowmo: 0, music, skillCd: [0, 0], usedAltars, shopRefreshes: 3, shopSold: [], shopChoices: [], merchant: "" };
}

function hitEnemy(engine: Engine, enemy: Enemy, rawDamage: number, knockback: number, audio: PixelAudio) {
  if (enemy.dead || enemy.dying > 0 || enemy.invulnerable > 0) return;
  const p = engine.player; const critical = engine.random() < p.stats.crit; const rarityScale = 1 + p.rarity * 0.17;
  const damage = rawDamage * p.stats.damage * rarityScale * (critical ? 1.85 : 1);
  enemy.health -= damage; enemy.flash = 0.1;
  const a = Math.atan2(enemy.y - p.y, enemy.x - p.x); enemy.vx += Math.cos(a) * knockback; enemy.vy += Math.sin(a) * knockback;
  p.health = Math.min(p.maxHealth, p.health + damage * p.stats.lifesteal); p.score += Math.floor(damage * (critical ? 2 : 1));
  engine.hitStop = Math.max(engine.hitStop, critical ? 0.07 : enemy.boss ? 0.03 : 0.025);
  engine.shake = Math.max(engine.shake, enemy.boss ? (critical ? 1.4 : 0.7) : (critical ? 4 : 2));
  engine.particles.push({ x: enemy.x, y: enemy.y, vx: 0, vy: 0, life: 0.16, maxLife: 0.16, color: critical ? "#fff7c2" : "#ffffff", size: 1, gravity: 0, ring: critical ? 12 : 7 });
  burst(engine, enemy.x, enemy.y, critical ? "#fff29a" : "#f7f1d0", critical ? 13 : 7, critical ? 80 : 50, 30);
  engine.particles.push({ x: enemy.x, y: enemy.y - 8, vx: 0, vy: -18, life: 0.5, maxLife: 0.5, color: critical ? "#ffe65c" : "#ffffff", size: 1, gravity: 0, text: `${critical ? "CRIT " : ""}${Math.round(damage)}` });
  audio.sfx("hit");
}

function friendlyShot(engine: Engine, x: number, y: number, angle: number, speed: number, damage: number, color: string, radius = 3, life = 1.2, pierce = 1) { engine.projectiles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, damage, life, friendly: true, color, pierce, boomerang: false, age: 0, hitIds: new Set() }); }

function tryAttack(engine: Engine, audio: PixelAudio) {
  const p = engine.player; if (p.attackCooldown > 0 || p.dashTime > 0) return;
  const weapon = p.weapon; const cooldowns: Record<WeaponId, number> = { fists: 0.28, carrot: 0.38, broccoli: 0.7, corn: 0.48, garlic: 0.66, pea: 0.27 };
  p.attackCooldown = cooldowns[weapon] / p.stats.attackSpeed; p.attackAnim = weapon === "broccoli" ? 0.28 : 0.18; setPose(p, "attack");
  if (weapon === "fists" || weapon === "carrot") { p.combo = p.comboTimer > 0 ? (p.combo % 3) + 1 : 1; p.comboTimer = weapon === "carrot" ? 0.52 : 0.62; } else { p.combo = 1; p.comboTimer = 0.4; }
  audio.sfx("attack"); if (weapon === "carrot") audio.sfx("slash");
  if (weapon === "pea" || weapon === "garlic") {
    const count = p.rarity >= 3 && weapon === "pea" ? 2 : 1;
    for (let i = 0; i < count; i += 1) { const a = p.facing + (i - (count - 1) / 2) * 0.13; const sp = weapon === "pea" ? 235 : 130; engine.projectiles.push({ x: p.x + Math.cos(a) * 9, y: p.y + Math.sin(a) * 9, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, radius: weapon === "pea" ? 2.5 : 4, damage: weapon === "pea" ? 13 : 27, life: weapon === "pea" ? 1.2 : 1.7, friendly: true, color: weapon === "pea" ? "#90e85f" : "#eee3c0", pierce: weapon === "pea" ? p.rarity : 7, boomerang: weapon === "garlic", age: 0, hitIds: new Set() }); }
    return;
  }
  const combo = Math.max(1, p.combo);
  const range = weapon === "fists" ? 25 : weapon === "carrot" ? (combo === 3 ? 46 : 38) : weapon === "broccoli" ? 34 : 52;
  const arc = weapon === "corn" ? 0.42 : weapon === "fists" ? 1.05 : weapon === "carrot" ? (combo === 3 ? 2.4 : 1.5) : 1.35;
  const baseDamage = weapon === "fists" ? 16 + combo * 3 : weapon === "carrot" ? 18 + combo * 6 : weapon === "broccoli" ? 49 : 35;
  const trail = weapon === "carrot" ? "#ffd9a0" : weapon === "broccoli" ? "#bff08a" : weapon === "corn" ? "#ffe68a" : "#ffffff";
  for (let i = 0; i < 6; i += 1) { const a = p.facing - arc / 2 + arc * (i / 5); const rr = range * (0.55 + 0.4 * (i % 2)); engine.particles.push({ x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, life: 0.16, maxLife: 0.16, color: trail, size: weapon === "carrot" ? 3 : 2, gravity: 0 }); }
  for (const e of engine.enemies) { if (e.dead) continue; const ta = Math.atan2(e.y - p.y, e.x - p.x); if (distance(p, e) <= range + e.radius && Math.abs(angleDelta(ta, p.facing)) < arc / 2) hitEnemy(engine, e, baseDamage, weapon === "broccoli" ? 115 : 68, audio); }
  if (weapon === "broccoli") burst(engine, p.x + Math.cos(p.facing) * 22, p.y + Math.sin(p.facing) * 22, "#89d85e", 18, 75, 20);
}

function useSkill(engine: Engine, idx: number, audio: PixelAudio) {
  const p = engine.player; const sk = WEAPON_SKILLS[p.weapon]?.[idx]; if (!sk) return; if (engine.skillCd[idx] > 0 || p.dashTime > 0) return;
  engine.skillCd[idx] = sk.cd; audio.sfx("skill"); const a = p.facing;
  if (sk.fx === "dashslash") { p.vx = Math.cos(a) * 280; p.vy = Math.sin(a) * 280; p.dashTime = 0.16; p.invulnerable = 0.22; for (const e of engine.enemies) if (!e.dead && distance(p, e) < 50 && Math.abs(angleDelta(Math.atan2(e.y - p.y, e.x - p.x), a)) < 1.2) hitEnemy(engine, e, 42, 90, audio); burst(engine, p.x, p.y, "#ffd9a0", 16, 70); }
  else if (sk.fx === "guard") { p.invulnerable = 1.2; p.health = Math.min(p.maxHealth, p.health + 14); burst(engine, p.x, p.y, "#8fe0cd", 18, 50); }
  else if (sk.fx === "shield") { p.invulnerable = 1.0; burst(engine, p.x, p.y, "#ffe68a", 16, 50); }
  else if (sk.fx === "shockwave") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 64) hitEnemy(engine, e, 34, 70, audio); engine.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, color: "#bff08a", size: 1, gravity: 0, ring: 6 }); engine.shake = 4; }
  else if (sk.fx === "slam") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 44) hitEnemy(engine, e, 62, 140, audio); engine.shake = 6; burst(engine, p.x, p.y, "#89d85e", 24, 90); }
  else if (sk.fx === "burst") { for (let i = 0; i < 5; i += 1) friendlyShot(engine, p.x, p.y, a + (i - 2) * 0.26, 240, 12, "#90e85f", 3, 1.1, 1); }
  else if (sk.fx === "snare") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 70) hitEnemy(engine, e, 18, 30, audio); engine.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.45, maxLife: 0.45, color: "#79c24c", size: 1, gravity: 0, ring: 6 }); }
  else if (sk.fx === "recall") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 96) { const ang = Math.atan2(p.y - e.y, p.x - e.x); e.vx += Math.cos(ang) * 120; e.vy += Math.sin(ang) * 120; hitEnemy(engine, e, 14, 0, audio); } burst(engine, p.x, p.y, "#eee3c0", 18, 60); }
  else if (sk.fx === "cloud") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 72) hitEnemy(engine, e, 12, 0, audio); for (let i = 0; i < 10; i += 1) engine.particles.push({ x: p.x + (engine.random() - 0.5) * 60, y: p.y + (engine.random() - 0.5) * 60, vx: 0, vy: -8, life: 0.6, maxLife: 0.6, color: "#d8d3ad", size: 3, gravity: -4 }); }
  else if (sk.fx === "lunge") { p.vx = Math.cos(a) * 320; p.vy = Math.sin(a) * 320; p.dashTime = 0.14; p.invulnerable = 0.18; for (const e of engine.enemies) if (!e.dead && distance(p, e) < 64 && Math.abs(angleDelta(Math.atan2(e.y - p.y, e.x - p.x), a)) < 0.5) hitEnemy(engine, e, 40, 60, audio); }
  else if (sk.fx === "flurry") { for (let k = 0; k < 4; k += 1) for (const e of engine.enemies) if (!e.dead && distance(p, e) < 34 && Math.abs(angleDelta(Math.atan2(e.y - p.y, e.x - p.x), a)) < 1.0) hitEnemy(engine, e, 10, 30, audio); burst(engine, p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16, "#fff4d0", 14, 60); }
  else if (sk.fx === "uppercut") { for (const e of engine.enemies) if (!e.dead && distance(p, e) < 36) { hitEnemy(engine, e, 30, 40, audio); e.vy -= 160; } engine.shake = 3; }
}

function damagePlayer(engine: Engine, amount: number, sx: number, sy: number, audio: PixelAudio) { const p = engine.player; if (p.invulnerable > 0 || engine.ended) return; p.health -= amount; p.invulnerable = 0.72; p.hurt = 0.24; setPose(p, "hurt"); const a = Math.atan2(p.y - sy, p.x - sx); p.vx += Math.cos(a) * 85; p.vy += Math.sin(a) * 85; engine.shake = Math.max(engine.shake, 5); burst(engine, p.x, p.y, "#ff5b62", 14, 80); audio.sfx("hurt"); }
function fire(engine: Engine, x: number, y: number, angle: number, speed: number, damage: number, color: string, radius = 3, pierce = 0, life = 3.2) { engine.projectiles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, damage, life, friendly: false, color, pierce, boomerang: false, age: 0, hitIds: new Set() }); }

function updateEnemies(engine: Engine, dt: number, audio: PixelAudio) {
  const p = engine.player;
  for (const e of engine.enemies) {
    e.anim += dt; if (e.dead) continue;
    if (e.dying > 0) { e.dying -= dt; e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt); e.x += e.vx * dt; e.y += e.vy * dt; continue; }
    e.flash = Math.max(0, e.flash - dt); e.attackCooldown -= dt; e.telegraph = Math.max(0, e.telegraph - dt); e.aiTimer -= dt; e.invulnerable = Math.max(0, e.invulnerable - dt);
    const ang = Math.atan2(p.y - e.y, p.x - e.x); const dist = distance(p, e);
    if (e.boss) bossAct(engine, e, dt, audio);
    else if (e.type === "fry") { const w = Math.sin(engine.elapsed * 6 + e.seed) * 0.6; e.vx += Math.cos(ang + w) * e.speed * dt * 6; e.vy += Math.sin(ang + w) * e.speed * dt * 6; if (e.aiTimer <= 0 && dist < 120) { e.telegraph = 0.18; e.vx = Math.cos(ang) * 240; e.vy = Math.sin(ang) * 240; e.aiTimer = 1.6; } }
    else if (e.type === "spiderFry") { const w = Math.sin(engine.elapsed * 9 + e.seed) * 1.1; e.vx += Math.cos(ang + w) * e.speed * dt * 7; e.vy += Math.sin(ang + w) * e.speed * dt * 7; if (e.aiTimer <= 0 && dist < 90) { e.telegraph = 0.14; e.vx = Math.cos(ang) * 280; e.vy = Math.sin(ang) * 280; e.aiTimer = 1.1; } }
    else if (e.type === "patty") { e.vx += Math.cos(ang) * e.speed * dt * 3.5; e.vy += Math.sin(ang) * e.speed * dt * 3.5; if (e.aiTimer <= 0 && dist < 60) { e.telegraph = 0.4; e.aiState = 1; e.aiTimer = 2.2; } if (e.aiState === 1 && e.telegraph <= 0) { e.vx = Math.cos(ang) * 180; e.vy = Math.sin(ang) * 180; e.aiState = 0; engine.shake = Math.max(engine.shake, 2); } }
    else if (e.type === "cheeseBlob") { const kdir = dist > 110 ? 1 : dist < 80 ? -1 : 0; e.vx += Math.cos(ang) * kdir * e.speed * dt * 4; e.vy += Math.sin(ang) * kdir * e.speed * dt * 4; if (e.attackCooldown <= 0 && dist < 180) { e.telegraph = 0.35; fire(engine, e.x, e.y, ang, 70, e.damage * 0.7, "#f2d77b", 5); e.attackCooldown = 1.8; } }
    else if (e.type === "bat") { const orbit = ang + Math.PI / 2 + Math.sin(engine.elapsed * 3 + e.seed) * 0.8; const want = dist > 70 ? ang : orbit; e.vx += Math.cos(want) * e.speed * dt * 6; e.vy += Math.sin(want) * e.speed * dt * 6; if (e.aiTimer <= 0 && dist < 90) { e.vx = Math.cos(ang) * 200; e.vy = Math.sin(ang) * 200; e.aiTimer = 1.4; } }
    else if (e.type === "pizza" || e.type === "donut") { const kdir = dist > 120 ? 1 : dist < 90 ? -1 : 0; const strafe = ang + Math.PI / 2 * (Math.sin(e.seed + engine.elapsed) > 0 ? 1 : -1); e.vx += (Math.cos(ang) * kdir + Math.cos(strafe) * 0.7) * e.speed * dt * 5; e.vy += (Math.sin(ang) * kdir + Math.sin(strafe) * 0.7) * e.speed * dt * 5; if (e.attackCooldown <= 0 && dist < 200) { e.telegraph = 0.3; const n = e.elite ? 3 : (e.type === "donut" ? 1 : 2); for (let i = 0; i < n; i += 1) fire(engine, e.x, e.y, ang + (i - (n - 1) / 2) * 0.22, e.type === "donut" ? 108 : 86, e.damage * 0.7, e.type === "donut" ? "#ff9ed1" : "#ff8666"); e.attackCooldown = e.elite ? 1.1 : 1.7; } }
    else if (e.type === "hotdog") { e.vx += Math.cos(ang) * e.speed * dt * 4; e.vy += Math.sin(ang) * e.speed * dt * 4; if (e.aiTimer <= 0 && dist < 150 && dist > 40) { e.telegraph = 0.4; e.aiState = 1; e.aiTimer = 2.4; } if (e.aiState === 1 && e.telegraph <= 0) { e.vx = Math.cos(ang) * 220; e.vy = Math.sin(ang) * 220; e.aiState = 0; } }
    else if (e.type === "candy") { const hop = Math.abs(Math.sin(engine.elapsed * 5 + e.seed)); e.vx += Math.cos(ang) * e.speed * dt * 5; e.vy += Math.sin(ang) * e.speed * dt * 5 - hop * 8 * dt; if (e.attackCooldown <= 0 && dist < 150) { e.telegraph = 0.25; fire(engine, e.x, e.y, ang, 95, e.damage * 0.7, "#ff7fb0", 3); e.attackCooldown = 1.5; } }
    else { e.vx += Math.cos(ang) * e.speed * dt * 5; e.vy += Math.sin(ang) * e.speed * dt * 5; if (e.elite && e.attackCooldown <= 0 && dist < 160) { e.telegraph = 0.3; for (let i = 0; i < 3; i += 1) fire(engine, e.x, e.y, ang + (i - 1) * 0.3, 90, e.damage * 0.6, "#ffb14a"); e.attackCooldown = 1.4; } }
    const drag = Math.pow(0.0015, dt); e.vx *= drag; e.vy *= drag;
    e.x = clamp(e.x + e.vx * dt, ROOM.left + e.radius, ROOM.right - e.radius); e.y = clamp(e.y + e.vy * dt, ROOM.top + e.radius, ROOM.bottom - e.radius);
    if (dist < e.radius + p.radius + 1 && e.attackCooldown <= 0 && e.invulnerable <= 0 && e.type !== "pizza" && e.type !== "donut" && e.type !== "cheeseBlob") { damagePlayer(engine, e.damage, e.x, e.y, audio); e.attackCooldown = 0.9; }
  }
  for (const e of engine.enemies) {
    if (!e.dead && e.health <= 0 && e.dying <= 0) {
      e.dead = true; e.dying = e.boss ? 1.0 : 0.34; e.vx = (engine.random() - 0.5) * 50; e.vy = -36;
      const xp = e.boss ? 95 : e.elite ? 30 : 11 + engine.dungeon * 2; const gold = e.boss ? 85 : e.elite ? 18 : 3 + Math.floor(engine.random() * 5);
      p.xp += xp; p.score += e.boss ? 2600 : e.elite ? 420 : 120; engine.kills += 1;
      if (e.boss) { engine.shake = 12; engine.slowmo = 0.85; engine.hitStop = 0.12; burst(engine, e.x, e.y, "#ffcf54", 46, 140, 20); burst(engine, e.x, e.y, "#ff7a3a", 30, 100, 30); engine.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, color: "#fff2b0", size: 1, gravity: 0, ring: 8 }); audio.sfx("boom"); window.setTimeout(() => { if (!engine.ended) audio.sfx("crystal"); }, 220); engine.pickups.push({ type: "crystal", x: e.x, y: e.y, value: 1, age: 0, vx: 0, vy: -30, groundY: e.y + 4, grounded: false }); engine.music = `d${engine.dungeon}`; }
      else { burst(engine, e.x, e.y, e.type === "candy" ? "#ff9ed1" : e.type === "cheeseBlob" ? "#f2d77b" : "#ff8a54", e.elite ? 20 : 12, e.elite ? 90 : 70); const drops = e.elite ? 4 : engine.random() < 0.8 ? 1 : 0; for (let i = 0; i < drops; i += 1) spawnCoin(engine, e.x, e.y, Math.ceil(gold / Math.max(1, drops))); }
    }
  }
  engine.enemies = engine.enemies.filter((e) => e.dying > 0 || !e.dead);
}

function bossAct(engine: Engine, e: Enemy, _dt: number, audio: PixelAudio) {
  const p = engine.player; const ang = Math.atan2(p.y - e.y, p.x - e.x);
  const ratio = e.health / e.maxHealth; e.phase = ratio < 0.34 ? 3 : ratio < 0.68 ? 2 : 1;
  e.vx += Math.cos(ang) * e.speed * _dt * 2.2; e.vy += Math.sin(ang) * e.speed * _dt * 2.2;
  const fireNow = (delay: number, fn: () => void) => { e.telegraph = delay / 1000 + 0.05; window.setTimeout(() => { if (engine.ended || e.dead) return; fn(); engine.shake = Math.max(engine.shake, 2.4); }, delay); };
  if (e.attackCooldown > 0) return;
  const d = engine.dungeon; const step = e.aiState; e.aiState = (e.aiState + 1) % 3;
  if (d === 0) { e.attackCooldown = 2.0 - e.phase * 0.25; if (step === 0) fireNow(420, () => { const a = Math.atan2(p.y - e.y, p.x - e.x); e.vx = Math.cos(a) * 260; e.vy = Math.sin(a) * 260; burst(engine, e.x, e.y, "#e5a04b", 10, 60); }); else if (step === 1) fireNow(500, () => { for (let i = 0; i < 2 + e.phase; i += 1) spawnEnemy(engine, "slime", clamp(e.x + (engine.random() - 0.5) * 60, 60, 420), clamp(e.y + (engine.random() - 0.5) * 40, 60, 220)); audio.sfx("door"); }); else fireNow(560, () => { for (let i = 0; i < 10; i += 1) fire(engine, e.x, e.y, (i / 10) * Math.PI * 2, 80 + e.phase * 12, e.damage * 0.6, "#e7b34d"); engine.shake = 6; }); }
  else if (d === 1) { e.attackCooldown = 2.1 - e.phase * 0.2; if (step === 0) fireNow(520, () => { fire(engine, e.x, e.y, ang, 70, e.damage * 0.9, "#ffe173", 6, 0, 4); audio.sfx("boom"); }); else if (step === 1) fireNow(600, () => { for (let i = 0; i < 12; i += 1) fire(engine, e.x, e.y, (i / 12) * Math.PI * 2, 70, e.damage * 0.55, "#f2d77b"); engine.shake = 5; }); else fireNow(480, () => { for (let i = 0; i < 3; i += 1) spawnEnemy(engine, "cheeseBlob", clamp(e.x + (i - 1) * 36, 60, 420), clamp(e.y + 30, 60, 220)); }); }
  else if (d === 2) { e.attackCooldown = 2.0 - e.phase * 0.2; if (step === 0) fireNow(360, () => { e.invulnerable = 1.0; burst(engine, e.x, e.y, "#6de0fa", 14, 70); window.setTimeout(() => { if (e.dead) return; e.invulnerable = 0; e.x = clamp(p.x + (engine.random() - 0.5) * 80, 80, 400); e.y = clamp(p.y + (engine.random() - 0.5) * 60, 70, 210); burst(engine, e.x, e.y, "#6de0fa", 14, 70); for (let i = 0; i < 8; i += 1) fire(engine, e.x, e.y, (i / 8) * Math.PI * 2, 90, e.damage * 0.5, "#6de0fa"); }, 900); }); else if (step === 1) fireNow(440, () => { for (let i = 0; i < 5; i += 1) window.setTimeout(() => { if (e.dead) return; const a = Math.atan2(p.y - e.y, p.x - e.x); fire(engine, e.x, e.y, a, 150, e.damage * 0.5, "#9af0ff", 3); }, i * 70); }); else fireNow(420, () => { for (let i = 0; i < 3; i += 1) { const a = ang + (i - 1) * 0.5; fire(engine, e.x, e.y, a, 36, e.damage * 0.4, "#3fa6d8", 7, 0, 3.2); } }); }
  else if (d === 3) { e.attackCooldown = 1.9 - e.phase * 0.2; if (step === 0) fireNow(380, () => { fire(engine, e.x, e.y, ang, 120, e.damage * 0.7, "#ff5e89", 4, 2); audio.sfx("slash"); }); else if (step === 1) fireNow(500, () => { const n = e.phase; for (let i = 0; i < n; i += 1) spawnEnemy(engine, "candy", clamp(e.x + (engine.random() - 0.5) * 70, 60, 420), clamp(e.y + (engine.random() - 0.5) * 50, 60, 220)); burst(engine, e.x, e.y, "#ff9ed1", 18, 80); }); else fireNow(420, () => { e.vx = Math.cos(ang) * 200; e.vy = Math.sin(ang) * 200; for (let i = 0; i < 4; i += 1) fire(engine, e.x, e.y, ang + (i - 1.5) * 0.4, 50, e.damage * 0.4, "#ff7fb0", 6, 0, 2.6); }); }
  else { e.attackCooldown = 1.7 - e.phase * 0.18; if (step === 0) fireNow(420, () => { const a = Math.atan2(p.y - e.y, p.x - e.x); e.vx = Math.cos(a) * 240; e.vy = Math.sin(a) * 240; for (let i = 0; i < 3; i += 1) fire(engine, e.x, e.y, a + (i - 1) * 0.3, 110, e.damage * 0.6, "#ff7566"); }); else if (step === 1) fireNow(520, () => { for (let i = 0; i < 2 + e.phase; i += 1) spawnEnemy(engine, randomEnemyType(engine, i), clamp(e.x + (engine.random() - 0.5) * 80, 60, 420), clamp(e.y + (engine.random() - 0.5) * 60, 60, 220)); }); else fireNow(640, () => { const count = 14 + e.phase * 2; for (let i = 0; i < count; i += 1) fire(engine, e.x, e.y, engine.elapsed * 0.7 + (i / count) * Math.PI * 2, 84 + e.phase * 12, e.damage * 0.55, "#ff7566"); engine.shake = 7; audio.sfx("boom"); }); }
}

function updateProjectiles(engine: Engine, dt: number, audio: PixelAudio) {
  const p = engine.player;
  for (const pr of engine.projectiles) {
    pr.age += dt; pr.life -= dt;
    if (pr.boomerang && pr.age > 0.68) { const a = Math.atan2(p.y - pr.y, p.x - pr.x); pr.vx += Math.cos(a) * 310 * dt; pr.vy += Math.sin(a) * 310 * dt; const sp = Math.hypot(pr.vx, pr.vy); if (sp > 145) { pr.vx = (pr.vx / sp) * 145; pr.vy = (pr.vy / sp) * 145; } if (distance(pr, p) < 9) pr.life = 0; }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.friendly) { for (const e of engine.enemies) { if (e.dead) continue; if (!pr.hitIds.has(e.id) && distance(pr, e) < pr.radius + e.radius) { pr.hitIds.add(e.id); hitEnemy(engine, e, pr.damage, pr.boomerang ? 40 : 26, audio); pr.pierce -= 1; if (pr.pierce < 0) pr.life = 0; } } }
    else if (distance(pr, p) < pr.radius + p.radius) { damagePlayer(engine, pr.damage, pr.x, pr.y, audio); pr.life = 0; }
    if (pr.x < ROOM.left || pr.x > ROOM.right || pr.y < ROOM.top || pr.y > ROOM.bottom) pr.life = 0;
  }
  engine.projectiles = engine.projectiles.filter((pr) => pr.life > 0);
}

function openLevelUp(engine: Engine, props: Props) { const choices = getUpgradeChoices(engine.random, engine.player.stats.luck); engine.currentChoices = choices; engine.modal = { type: "level", title: `Level ${engine.player.level}`, subtitle: "Choose one gift from the garden.", choices }; engine.paused = true; engine.player.levelUpTime = 1.4; engine.levelUpFx = 1; setPose(engine.player, "levelup"); props.audio.sfx("level"); props.onModal(engine.modal); }

function updatePickups(engine: Engine, dt: number, props: Props) {
  const p = engine.player;
  for (const pk of engine.pickups) {
    pk.age += dt;
    if (pk.type === "gold") { if (!pk.grounded) { pk.vy += 260 * dt; pk.x += pk.vx * dt; pk.y += pk.vy * dt; pk.x = clamp(pk.x, ROOM.left + 6, ROOM.right - 6); if (pk.y >= pk.groundY) { pk.y = pk.groundY; pk.vy *= -0.32; pk.vx *= 0.6; if (Math.abs(pk.vy) < 14) { pk.grounded = true; pk.vy = 0; } } } else if (distance(pk, p) < 48) { const a = Math.atan2(p.y - pk.y, p.x - pk.x); const pull = 200 * dt; pk.x += Math.cos(a) * pull; pk.y += Math.sin(a) * pull; } }
    if (distance(pk, p) < (pk.grounded || pk.type !== "gold" ? 13 : 11)) {
      if (pk.type === "gold") { p.gold += pk.value; p.score += pk.value * 4; props.audio.sfx("coin"); burst(engine, pk.x, pk.y, "#ffd45c", 6, 50); }
      else if (pk.type === "chest") { openChest(engine, pk, props); }
      else if (pk.type === "heal") { p.health = Math.min(p.maxHealth, p.health + pk.value); burst(engine, pk.x, pk.y, "#67eb83", 18, 60); props.audio.sfx("level"); }
      else if (pk.type === "crystal") { p.crystals += 1; p.score += 5000; p.crystalTime = 1.1; setPose(p, "crystal"); props.audio.sfx("crystal"); burst(engine, pk.x, pk.y, DUNGEONS[engine.dungeon].accent, 48, 125); engine.shake = 9; if (engine.dungeon === 4) { p.victoryTime = 99; setPose(p, "victory"); finishRun(engine, props, true); } else window.setTimeout(() => { if (!engine.ended) goNextDungeon(engine, props); }, 650); }
      pk.value = -999;
    }
  }
  engine.pickups = engine.pickups.filter((pk) => pk.value !== -999);
}

function finishRun(engine: Engine, props: Props, victory: boolean) { if (engine.ended) return; engine.ended = true; engine.paused = true; engine.music = victory ? "victory" : "gameover"; victory ? props.audio.sfx("victory") : props.audio.sfx("death"); props.onHud(buildHud(engine)); props.onRunEnd({ victory, score: Math.floor(engine.player.score + engine.player.crystals * 1000), elapsed: engine.elapsed, dungeon: engine.dungeon + 1, level: engine.player.level, crystals: engine.player.crystals, enemiesDefeated: engine.kills, difficulty: engine.difficulty }); }
function swapWeapon(engine: Engine, audio: PixelAudio) { const p = engine.player; if (p.weapons.length < 2) return; p.activeSlot = (p.activeSlot + 1) % p.weapons.length; p.weapon = p.weapons[p.activeSlot]; p.rarity = p.weaponRarities[p.activeSlot] ?? 0; p.swapFlash = 0.4; p.attackCooldown = Math.min(p.attackCooldown, 0.12); burst(engine, p.x, p.y, "#bfe8ff", 8, 40, 10); audio.sfx("swap"); }
function getDoors(engine: Engine): DoorState[] { if (engine.phase !== "dungeon") return []; const node = nodeOf(engine); const open = !isCombat(node.type) || node.cleared; return (Object.keys(DELTA) as Dir[]).filter((d) => node.doors[d] !== undefined).map((d) => ({ dir: d, open })); }

function update(engine: Engine, dt: number, props: Props) {
  if (engine.paused || engine.ended) return;
  const p = engine.player, input = engine.input;
  engine.elapsed += dt; engine.roomAge += dt; engine.transition = Math.max(0, engine.transition - dt * 1.8); engine.shake = Math.max(0, engine.shake - dt * 24); engine.levelUpFx = Math.max(0, engine.levelUpFx - dt * 1.3); engine.slowmo = Math.max(0, engine.slowmo - dt);
  p.attackCooldown = Math.max(0, p.attackCooldown - dt); p.attackAnim = Math.max(0, p.attackAnim - dt); p.dashCooldown = Math.max(0, p.dashCooldown - dt); p.dashTime = Math.max(0, p.dashTime - dt); p.invulnerable = Math.max(0, p.invulnerable - dt); p.comboTimer = Math.max(0, p.comboTimer - dt); p.hurt = Math.max(0, p.hurt - dt); p.swapFlash = Math.max(0, p.swapFlash - dt); p.victoryTime = Math.max(0, p.victoryTime - dt); p.interactTime = Math.max(0, p.interactTime - dt); p.levelUpTime = Math.max(0, p.levelUpTime - dt); p.crystalTime = Math.max(0, p.crystalTime - dt);
  engine.skillCd = engine.skillCd.map((c) => Math.max(0, c - dt));
  if (p.comboTimer <= 0) p.combo = 0;
  for (const g of p.trail) g.life -= dt; p.trail = p.trail.filter((g) => g.life > 0);
  let mx = Number(input.keys.has("KeyD") || input.keys.has("ArrowRight")) - Number(input.keys.has("KeyA") || input.keys.has("ArrowLeft"));
  let my = Number(input.keys.has("KeyS") || input.keys.has("ArrowDown")) - Number(input.keys.has("KeyW") || input.keys.has("ArrowUp"));
  mx += input.touchX; my += input.touchY;
  const gp = navigator.getGamepads?.()[0]; let gpAtk = false;
  if (gp) { mx += Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0; my += Math.abs(gp.axes[1]) > 0.15 ? gp.axes[1] : 0; gpAtk = Boolean(gp.buttons[0]?.pressed); if (gp.buttons[1]?.pressed) input.dashPressed = true; if (gp.buttons[3]?.pressed) input.swapPressed = true; }
  const mag = Math.hypot(mx, my); if (mag > 1) { mx /= mag; my /= mag; } const moving = mag > 0.12;
  if (moving && !input.pointerDown) p.facing = Math.atan2(my, mx); if (input.pointerDown) p.facing = Math.atan2(input.pointerY - p.y, input.pointerX - p.x);
  if (input.dashPressed && p.dashCooldown <= 0) { let dx = mx, dy = my; if (Math.hypot(dx, dy) < 0.1) { dx = Math.cos(p.facing); dy = Math.sin(p.facing); } const l = Math.max(0.1, Math.hypot(dx, dy)); p.vx = (dx / l) * 250; p.vy = (dy / l) * 250; p.dashTime = 0.14; p.invulnerable = 0.24; p.dashCooldown = 1.15 / p.stats.dash; burst(engine, p.x, p.y, "#a8f27b", 10, 45, 10); props.audio.sfx("dash"); if (engine.phase === "tutorial") { engine.tutorialFlags.dash = true; updateTutorialPrompt(engine); } } input.dashPressed = false;
  if (p.dashTime <= 0) { const sp = 76 * p.stats.speed; p.vx += mx * sp * dt * 10; p.vy += my * sp * dt * 10; } else if (engine.random() < 0.65) engine.particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.08, vy: -p.vy * 0.08, life: 0.2, maxLife: 0.2, color: "#75bd5b", size: 5, gravity: 0 });
  const drag = Math.pow(p.dashTime > 0 ? 0.02 : 0.0003, dt); p.vx *= drag; p.vy *= drag;
  p.x = clamp(p.x + p.vx * dt, ROOM.left + p.radius, ROOM.right - p.radius); p.y = clamp(p.y + p.vy * dt, ROOM.top + p.radius, ROOM.bottom - p.radius);
  if (p.dashTime > 0 && engine.random() < 0.9) p.trail.push({ x: p.x, y: p.y, life: 0.22, facingLeft: Math.cos(p.facing) < 0, vertical: p.vertical });
  if (p.wasDashing && p.dashTime <= 0) dustPuff(engine, p.x, p.y + 7, 6); p.wasDashing = p.dashTime > 0;
  if (moving && p.dashTime <= 0) { p.footstep -= dt; if (p.footstep <= 0) { p.footstep = 0.16; engine.particles.push({ x: p.x + (engine.random() - 0.5) * 4, y: p.y + 7, vx: (engine.random() - 0.5) * 8, vy: -3, life: 0.22, maxLife: 0.22, color: "#b9d59a", size: 2, gravity: 8 }); } }
  if (input.swapPressed) { swapWeapon(engine, props.audio); if (engine.phase === "tutorial") { engine.tutorialFlags.swap = true; updateTutorialPrompt(engine); } } input.swapPressed = false;
  if (input.pointerDown || gpAtk || input.keys.has("Space") || input.keys.has("KeyJ")) { tryAttack(engine, props.audio); if (engine.phase === "tutorial") { engine.tutorialFlags.attack = true; updateTutorialPrompt(engine); } }
  if (input.interactPressed) {
    if (engine.phase === "tutorial" && distance(p, TUTORIAL_SIGN) < 26) { engine.tutorialFlags.interact = true; updateTutorialPrompt(engine); engine.modal = { type: "note", title: "Sage Celery", message: "Well done, sprout! When you feel ready, leap into the glowing portal on the right.", portrait: "celery" }; engine.paused = true; p.interactTime = 0.8; setPose(p, "interact"); props.audio.sfx("ui"); props.onModal(engine.modal); }
    else if (engine.phase === "dungeon") {
      if (engine.notePresent && !engine.noteRead && distance(p, { x: 112, y: 62 }) < 30) { engine.noteRead = true; p.interactTime = 0.8; setPose(p, "interact"); const bank = (engine as Engine & { noteBank?: readonly string[] }).noteBank ?? HEALTH_NOTES; engine.modal = { type: "note", title: "A note from Sage Celery", message: bank[engine.noteIndex] ?? HEALTH_NOTES[0], portrait: "celery" }; engine.paused = true; props.audio.sfx("ui"); props.onModal(engine.modal); }
      else if (engine.roomType === "Shop" && distance(p, MERCH) < 42) openShop(engine, props);
      else if (engine.roomType === "Event room" && !nodeOf(engine).altarUsed && distance(p, ALTAR) < 42) openQuiz(engine, props);
    }
  } input.interactPressed = false;
  if (moving && engine.phase === "tutorial") { engine.tutorialFlags.move = true; updateTutorialPrompt(engine); }
  const movingNow = Math.hypot(p.vx, p.vy) > 7; let desired: PlayerPose = "idle";
  if (p.hurt > 0) desired = "hurt"; else if (p.victoryTime > 0) desired = "victory"; else if (p.crystalTime > 0) desired = "crystal"; else if (p.levelUpTime > 0) desired = "levelup"; else if (p.interactTime > 0) desired = "interact"; else if (p.attackAnim > 0) desired = "attack"; else if (p.dashTime > 0) desired = "dash"; else if (movingNow) desired = "walk";
  if (movingNow) p.vertical = Math.abs(p.vy) > Math.abs(p.vx) + 6 ? (p.vy < 0 ? -1 : 1) : 0;
  setPose(p, desired); p.poseTime += dt; const fps = POSE_FPS[p.pose], frames = POSE_FRAMES[p.pose];
  if (POSE_DURATION[p.pose]) p.frame = Math.min(frames - 1, Math.floor(p.poseTime / (POSE_DURATION[p.pose]! / frames))); else p.frame = Math.floor(p.poseTime * fps) % frames;
  if (engine.phase === "dungeon") {
    updateEnemies(engine, dt, props.audio); updateProjectiles(engine, dt, props.audio); updatePickups(engine, dt, props);
    const hd = hazardDamageAt(engine.features, p.x, p.y, engine.elapsed); if (hd > 0) { p.health -= hd * dt; if (Math.random() < dt * 3) { p.hurt = Math.max(p.hurt, 0.12); engine.shake = Math.max(engine.shake, 2); burst(engine, p.x, p.y, "#ff7a3a", 4, 30); props.audio.sfx("hurt"); } }
    const alive = engine.enemies.some((e) => !e.dead); const crystalWaiting = engine.pickups.some((pk) => pk.type === "crystal");
    if (!alive && !crystalWaiting && engine.roomAge > 0.8 && isCombat(nodeOf(engine).type)) { if (!engine.roomCleared) { engine.roomCleared = true; nodeOf(engine).cleared = true; props.onHud(buildHud(engine)); } }
    for (const ds of getDoors(engine)) { const z = DOOR_ZONE[ds.dir]; if (ds.open && distance(p, z) < 12) { const nb = nodeOf(engine).doors[ds.dir]; if (nb !== undefined) { engine.entryDir = OPP[ds.dir]; props.audio.sfx("door"); enterRoom(engine, nb, props); break; } } }
  } else if (p.x > ROOM.right - 16) advanceTutorial(engine, props);
  engine.weather -= dt;
  if (engine.weather <= 0) { engine.weather = 0.22; if (engine.particles.length < 300) { const dn = engine.phase === "tutorial" ? -1 : engine.dungeon; const x = ROOM.left + engine.random() * (ROOM.right - ROOM.left); if (dn === -1 || dn === 0) engine.particles.push({ x, y: ROOM.top, vx: 8 + engine.random() * 8, vy: 10 + engine.random() * 8, life: 2.2, maxLife: 2.2, color: dn === -1 ? "#ff8b8b" : "#9bd35f", size: 2, gravity: 4 }); else if (dn === 1) engine.particles.push({ x, y: ROOM.top, vx: 0, vy: 4, life: 2.5, maxLife: 2.5, color: "#b9c98a", size: 1, gravity: 2 }); else if (dn === 2) engine.particles.push({ x, y: ROOM.top, vx: 0, vy: 18, life: 1.6, maxLife: 1.6, color: "#8fe6ff", size: 2, gravity: 20 }); else if (dn === 3) engine.particles.push({ x, y: ROOM.bottom, vx: (engine.random() - 0.5) * 6, vy: -12, life: 2, maxLife: 2, color: "#f2a8e8", size: 2, gravity: -4 }); else engine.particles.push({ x, y: ROOM.top, vx: (engine.random() - 0.5) * 6, vy: 14, life: 2, maxLife: 2, color: "#5a4a3a", size: 2, gravity: 6 }); } }
  for (const pt of engine.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.gravity * dt; if (pt.ring) pt.ring += dt * 60; }
  engine.particles = engine.particles.filter((pt) => pt.life > 0 && (pt.y < ROOM.bottom + 20 || pt.gravity < 0));
  if (p.health <= 0) finishRun(engine, props, false);
  if (p.xp >= p.xpNext && !engine.ended && engine.phase === "dungeon") { p.xp -= p.xpNext; p.level += 1; p.xpNext = Math.floor(p.xpNext * 1.3 + 8); openLevelUp(engine, props); }
  engine.hudClock += dt; if (engine.hudClock > 0.08) { engine.hudClock = 0; props.onHud(buildHud(engine)); }
}

function pixelText(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, color = "#fff", size = 8, align: CanvasTextAlign = "left") { ctx.save(); ctx.font = `700 ${size}px "Silkscreen", ui-monospace, monospace`; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillStyle = "rgba(8,15,12,.75)"; ctx.fillText(t, x + 1, y + 1); ctx.fillStyle = color; ctx.fillText(t, x, y); ctx.restore(); }

function drawDecorations(ctx: CanvasRenderingContext2D, engine: Engine, time: number) {
  if (engine.phase !== "tutorial") return;
  const rng = mulberry32(engine.seed * 7 + 999); const props = []; for (let i = 0; i < 12; i += 1) props.push({ x: ROOM.left + 18 + rng() * (ROOM.right - ROOM.left - 36), y: ROOM.top + 14 + rng() * (ROOM.bottom - ROOM.top - 28), r: rng() });
  for (const pr of props) { const x = Math.round(pr.x), y = Math.round(pr.y); const kind = Math.floor(pr.r * 5); ctx.globalAlpha = 0.92; if (kind === 0) { ctx.fillStyle = "#6b4326"; ctx.fillRect(x - 2, y - 4, 4, 12); ctx.fillStyle = "#2f7a3c"; ctx.fillRect(x - 9, y - 16, 18, 13); ctx.fillStyle = "#4aa04f"; ctx.fillRect(x - 7, y - 14, 14, 9); ctx.fillStyle = "#e2473f"; ctx.fillRect(x - 5, y - 11, 2, 2); ctx.fillRect(x + 3, y - 9, 2, 2); } else if (kind === 1) { const sw = Math.sin(time * 2 + x) * 1.5; ctx.fillStyle = "#79c24c"; ctx.fillRect(x - 3 + sw, y - 5, 2, 5); ctx.fillRect(x + sw, y - 6, 2, 6); ctx.fillRect(x + 3 + sw, y - 4, 2, 4); } else if (kind === 2) { ctx.fillStyle = "#3f8f3f"; ctx.fillRect(x, y - 4, 1, 4); ctx.fillStyle = ["#ffd35a", "#ff8fb0", "#b58bff", "#ffffff"][Math.floor(pr.r * 40) % 4]; ctx.fillRect(x - 1, y - 6, 3, 3); } else if (kind === 3) { ctx.fillStyle = "#efe4c4"; ctx.fillRect(x - 1, y - 2, 2, 3); ctx.fillStyle = "#d9453f"; ctx.fillRect(x - 3, y - 4, 6, 3); } else { ctx.fillStyle = "#3fa6d8"; ctx.fillRect(x - 6, y, 12, 3); ctx.fillStyle = "#bdecff"; ctx.globalAlpha = 0.4 + Math.sin(time * 3 + x) * 0.3; ctx.fillRect(x - 4 + ((time * 8 + x) % 8), y, 2, 1); ctx.globalAlpha = 0.92; } ctx.globalAlpha = 1; }
  ctx.fillStyle = "#6b4326"; for (let fx = ROOM.left + 6; fx < ROOM.right - 6; fx += 18) { ctx.fillRect(fx, ROOM.top + 2, 3, 10); ctx.fillRect(fx - 2, ROOM.top + 4, 7, 2); ctx.fillRect(fx - 2, ROOM.top + 8, 7, 2); }
  for (let i = 0; i < 3; i += 1) { const bx = 120 + i * 110 + Math.sin(time * 1.3 + i * 2) * 22; const by = 90 + i * 30 + Math.cos(time * 2 + i) * 10; const wing = Math.sin(time * 16 + i) > 0 ? 3 : 1; ctx.fillStyle = ["#ff9ed1", "#b58bff", "#ffe27a"][i]; ctx.fillRect(bx - wing, by - 1, wing, 2); ctx.fillRect(bx + 1, by - 1, wing, 2); ctx.fillStyle = "#2a2230"; ctx.fillRect(bx, by - 1, 1, 2); }
  ctx.fillStyle = "#6b4326"; ctx.fillRect(TUTORIAL_SIGN.x - 1, TUTORIAL_SIGN.y - 2, 2, 10); ctx.fillStyle = "#caa15a"; ctx.fillRect(TUTORIAL_SIGN.x - 8, TUTORIAL_SIGN.y - 8, 16, 8); ctx.fillStyle = "#5a3d1d"; ctx.fillRect(TUTORIAL_SIGN.x - 6, TUTORIAL_SIGN.y - 6, 12, 1); ctx.fillRect(TUTORIAL_SIGN.x - 6, TUTORIAL_SIGN.y - 3, 9, 1);
  if (!engine.tutorialFlags.interact && distance(engine.player, TUTORIAL_SIGN) < 26) pixelText(ctx, "E", TUTORIAL_SIGN.x, TUTORIAL_SIGN.y - 14, "#fff2a8", 7, "center");
  const ready = TUTORIAL_STEPS.every((s) => engine.tutorialFlags[s.id]); const x = 438, y = HEIGHT / 2, pulse = 0.6 + Math.sin(time * 4) * 0.25;
  ctx.save(); ctx.globalAlpha = ready ? pulse : 0.35; ctx.fillStyle = ready ? "#eaffc5" : "#9bd35f"; ctx.fillRect(x - 7, y - 22, 14, 44); ctx.globalAlpha = ready ? 0.9 : 0.4; ctx.fillStyle = ready ? "#7ff6d0" : "#4f8a4a"; ctx.fillRect(x - 5, y - 18, 10, 36); ctx.fillStyle = "#fff"; ctx.globalAlpha = ready ? 0.7 : 0.2; for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 2, y - 14 + ((time * 20 + i * 9) % 28), 4, 2); ctx.restore(); pixelText(ctx, ready ? "PORTAL" : "TRAIN", x, y - 28, ready ? "#eaffc5" : "#9bd35f", 6, "center");
}

function drawMerchant(ctx: CanvasRenderingContext2D, time: number, dungeon: number) {
  const x = MERCH.x, y = MERCH.y; const bob = Math.round(Math.sin(time * 3) * 1);
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x - 9, y + 9, 18, 4);
  // body colour by merchant
  const cols = [["#3e823b", "#68a943"], ["#d9453f", "#ef6a5e"], ["#e8e2c2", "#cfc79a"], ["#f38b34", "#ffac5e"], ["#4f8f3a", "#79c24c"]][dungeon] ?? ["#3e823b", "#68a943"];
  ctx.fillStyle = "#10231a"; ctx.fillRect(x - 8, y - 9 + bob, 16, 18);
  ctx.fillStyle = cols[0]; ctx.fillRect(x - 7, y - 8 + bob, 14, 16); ctx.fillStyle = cols[1]; ctx.fillRect(x - 5, y - 7 + bob, 6, 6);
  ctx.fillStyle = "#17292d"; ctx.fillRect(x - 4, y - 4 + bob, 2, 2); ctx.fillRect(x + 2, y - 4 + bob, 2, 2);
  ctx.fillStyle = "#ec3742"; ctx.fillRect(x - 7, y + bob, 14, 3);
  // little stall counter
  ctx.fillStyle = "#5a3d1d"; ctx.fillRect(x - 16, y + 6, 32, 4); ctx.fillStyle = "#7a5230"; ctx.fillRect(x - 16, y + 6, 32, 1);
  // wares
  ctx.fillStyle = "#ffd35a"; ctx.fillRect(x - 12, y + 3, 3, 3); ctx.fillStyle = "#90e85f"; ctx.fillRect(x - 6, y + 3, 3, 3); ctx.fillStyle = "#ff7fb0"; ctx.fillRect(x + 6, y + 3, 3, 3);
  // speech glint
  ctx.globalAlpha = 0.5 + Math.sin(time * 4) * 0.3; pixelText(ctx, "!", x + 10, y - 14 + bob, "#fff2a8", 7, "center"); ctx.globalAlpha = 1;
}

function drawAltar(ctx: CanvasRenderingContext2D, time: number, used: boolean) {
  const x = ALTAR.x, y = ALTAR.y;
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x - 14, y + 14, 28, 4);
  ctx.fillStyle = used ? "#3a3540" : "#4a3f7a"; ctx.fillRect(x - 12, y + 2, 24, 12); ctx.fillStyle = used ? "#2a2630" : "#2e2450"; ctx.fillRect(x - 14, y + 12, 28, 3);
  ctx.fillStyle = used ? "#5a5560" : "#7f6ad8"; ctx.fillRect(x - 8, y - 6, 16, 9); ctx.fillStyle = used ? "#44404a" : "#5a4aa0"; ctx.fillRect(x - 6, y - 4, 12, 5);
  if (!used) { const g = 0.4 + Math.sin(time * 4) * 0.25; ctx.globalAlpha = g; ctx.fillStyle = "#c8a8ff"; ctx.fillRect(x - 2, y - 16, 4, 10); ctx.globalAlpha = g * 0.5; ctx.fillRect(x - 8, y - 22, 16, 16, ); ctx.globalAlpha = 1; ctx.fillStyle = "#efe6ff"; ctx.fillRect(x - 1, y - 14, 2, 4); pixelText(ctx, "E", x, y - 24, "#efe6ff", 7, "center"); }
  else pixelText(ctx, "USED", x, y - 12, "#8a8590", 6, "center");
}

function drawPickup(ctx: CanvasRenderingContext2D, pk: Pickup) {
  const bob = pk.type === "gold" && !pk.grounded ? 0 : Math.round(Math.sin(pk.age * 5) * 2); const x = Math.round(pk.x), y = Math.round(pk.y + bob);
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x - 7, pk.groundY + 5, 14, 3);
  if (pk.type === "gold") { ctx.fillStyle = "#9e641f"; ctx.fillRect(x - 3, y - 3, 6, 7); ctx.fillStyle = "#ffda54"; ctx.fillRect(x - 2, y - 4, 5, 6); ctx.fillStyle = "#fff29a"; ctx.fillRect(x - 1, y - 3, 1, 2); }
  else if (pk.type === "heal") { ctx.fillStyle = "#f0eee1"; ctx.fillRect(x - 7, y - 6, 14, 12); ctx.fillStyle = "#e65560"; ctx.fillRect(x - 2, y - 4, 4, 8); ctx.fillRect(x - 4, y - 2, 8, 4); }
  else if (pk.type === "chest") { const r = pk.rarity ?? "Wooden"; const body = r === "Crystal" ? "#3a6a64" : r === "Golden" ? "#c79020" : "#7a4a1e"; const trim = r === "Crystal" ? "#7ff6d0" : r === "Golden" ? "#ffe08a" : "#caa15a"; ctx.fillStyle = "#2a1810"; ctx.fillRect(x - 10, y - 6, 20, 13); ctx.fillStyle = body; ctx.fillRect(x - 9, y - 9, 18, 7); ctx.fillRect(x - 8, y - 4, 16, 9); ctx.fillStyle = trim; ctx.fillRect(x - 2, y - 3, 4, 6); if (r !== "Wooden") { ctx.globalAlpha = 0.4 + Math.sin(pk.age * 5) * 0.2; ctx.fillStyle = trim; ctx.fillRect(x - 13, y - 13, 26, 18); ctx.globalAlpha = 1; } }
  else { ctx.globalAlpha = 0.2 + Math.sin(pk.age * 6) * 0.08; ctx.fillStyle = "#e5fff8"; ctx.fillRect(x - 15, y - 15, 30, 30); ctx.globalAlpha = 1; ctx.fillStyle = "#a7fff0"; ctx.fillRect(x - 4, y - 10, 8, 20); ctx.fillRect(x - 8, y - 5, 16, 10); ctx.fillStyle = "#fff"; ctx.fillRect(x - 2, y - 8, 3, 7); }
}

function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, expr: "normal" | "hurt" | "dead" | "angry", blink: boolean, color = "#171821") {
  if (expr === "dead") { ctx.fillStyle = color; ctx.fillRect(x - 4, y - 1, 3, 1); ctx.fillRect(x - 3, y - 2, 1, 3); ctx.fillRect(x - 3, y, 1, 1); ctx.fillRect(x + 1, y - 1, 3, 1); ctx.fillRect(x + 2, y - 2, 1, 3); ctx.fillRect(x + 2, y, 1, 1); return; }
  if (expr === "hurt") { ctx.fillStyle = color; ctx.fillRect(x - 4, y, 3, 1); ctx.fillRect(x - 3, y - 1, 1, 1); ctx.fillRect(x + 1, y, 3, 1); ctx.fillRect(x + 2, y - 1, 1, 1); ctx.fillStyle = "#6fd0ff"; ctx.fillRect(x - 4, y + 2, 1, 2); ctx.fillRect(x + 3, y + 2, 1, 2); return; }
  if (blink) { ctx.fillStyle = color; ctx.fillRect(x - 4, y, 3, 1); ctx.fillRect(x + 1, y, 3, 1); return; }
  ctx.fillStyle = color; ctx.fillRect(x - 4, y - 1, 2, 2); ctx.fillRect(x + 2, y - 1, 2, 2); ctx.fillStyle = "#fff"; ctx.fillRect(x - 4, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1);
  if (expr === "angry") { ctx.fillStyle = color; ctx.fillRect(x - 4, y - 2, 2, 1); ctx.fillRect(x + 2, y - 2, 2, 1); }
}

function drawFriedChicken(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean, expr: "normal" | "hurt" | "dead" | "angry", blink: boolean, time: number) {
  const sq = 1 + Math.sin(e.anim * 3) * 0.04;
  // bucket body
  ctx.fillStyle = "#2a0a0a"; ctx.fillRect(x - 14, y + 2, 28, 14); ctx.fillStyle = flash ? "#fff" : "#d9453f"; ctx.fillRect(x - 13, y + 3, 26, 12); ctx.fillStyle = "#f0eee1"; ctx.fillRect(x - 13, y + 6, 26, 2); ctx.fillRect(x - 13, y + 10, 26, 2); ctx.fillStyle = "#d9453f"; ctx.fillRect(x - 3, y + 7, 6, 5);
  // crispy body
  ctx.fillStyle = "#2a1408"; ctx.fillRect(x - 16, y - 12 * sq, 32, 16 * sq); ctx.fillStyle = flash ? "#fff" : "#c8822f"; ctx.fillRect(x - 15, y - 11 * sq, 30, 14 * sq);
  for (let i = 0; i < 8; i += 1) { ctx.fillStyle = i % 2 ? "#a8651c" : "#e0a040"; ctx.fillRect(x - 13 + (i * 7) % 26, y - 9 * sq + (i % 3) * 3, 3, 2); }
  // red comb
  ctx.fillStyle = "#d9453f"; ctx.fillRect(x - 4, y - 16 * sq, 3, 4); ctx.fillRect(x, y - 17 * sq, 3, 5); ctx.fillRect(x + 4, y - 16 * sq, 3, 4);
  // drumstick in hand
  const swing = Math.sin(e.anim * 4) * 4;
  ctx.fillStyle = "#c8822f"; ctx.fillRect(x + 13, y - 6 + swing, 8, 6); ctx.fillStyle = "#efe4c4"; ctx.fillRect(x + 19, y - 4 + swing, 4, 2);
  drawFace(ctx, x, y - 4, expr, blink, "#2a1408");
  void time;
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number, dungeon: number) {
  const dying = e.dying > 0; const x = Math.round(e.x); const y = Math.round(e.y + (dying ? 0 : Math.sin(time * 4 + e.seed) * 1.5));
  const flash = e.flash > 0; const blink = !dying && Math.sin(time * 1.7 + e.seed) > 0.93; const burrowed = e.invulnerable > 0;
  const expr: "normal" | "hurt" | "dead" | "angry" = dying ? "dead" : flash ? "hurt" : (e.telegraph > 0 || e.elite) ? "angry" : "normal";
  ctx.save();
  if (burrowed) ctx.globalAlpha = 0.3;
  if (dying) { const t = 1 - e.dying / (e.boss ? 1.0 : 0.34); ctx.globalAlpha = (ctx.globalAlpha || 1) * (1 - t); ctx.translate(x, y); ctx.scale(1 + t * 0.6, 1 - t * 0.5); ctx.translate(-x, -y); }
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x - e.radius, y + e.radius - 1, e.radius * 2, 4);
  if (e.telegraph > 0 && !dying) { ctx.globalAlpha = (ctx.globalAlpha || 1) * (0.4 + Math.sin(time * 30) * 0.3); ctx.fillStyle = e.boss ? "#ff5252" : "#ffb14a"; const r = e.radius + 6 + (1 - e.telegraph / 0.5) * 8; ctx.fillRect(x - r, y - 1, r * 2, 2); ctx.fillRect(x - 1, y - r, 2, r * 2); ctx.globalAlpha = burrowed ? 0.3 : 1; }
  if (e.elite && e.type === "patty") { drawFriedChicken(ctx, x, y, e, flash, expr, blink, time); }
  else if (e.boss && dungeon === 4) {
    // Junk Food King — royal silhouette: cheese cape, burger/pizza pauldrons, fries crown, staff, big body
    const sq = 1 + Math.sin(e.anim * 2.4) * 0.03;
    // cheese cape behind
    ctx.fillStyle = "#e0b24a"; ctx.fillRect(x - 22, y - 6, 44, 22); ctx.fillStyle = "#f2d77b"; for (let i = 0; i < 6; i += 1) ctx.fillRect(x - 20 + i * 7, y + 12 + (i % 2) * 2, 4, 4);
    // body
    ctx.fillStyle = "#2a0c14"; ctx.fillRect(x - 18, y - 14 * sq, 36, 30 * sq); ctx.fillStyle = flash ? "#fff" : "#7a2230"; ctx.fillRect(x - 17, y - 13 * sq, 34, 28 * sq);
    // burger pauldrons
    ctx.fillStyle = "#e7b24b"; ctx.fillRect(x - 22, y - 8, 8, 6); ctx.fillRect(x + 14, y - 8, 8, 6); ctx.fillStyle = "#73a84c"; ctx.fillRect(x - 22, y - 4, 8, 2); ctx.fillRect(x + 14, y - 4, 8, 2);
    // pizza belt
    ctx.fillStyle = "#e7b24b"; ctx.fillRect(x - 14, y + 6, 28, 4); ctx.fillStyle = "#dc4f43"; ctx.fillRect(x - 8, y + 7, 3, 2); ctx.fillRect(x + 4, y + 7, 3, 2);
    // fries crown
    ctx.fillStyle = "#ffd44b"; for (let i = -3; i <= 3; i += 2) ctx.fillRect(x + i * 3, y - 20 * sq - Math.abs(i) , 2, 7);
    ctx.fillStyle = "#d9453f"; ctx.fillRect(x - 10, y - 14 * sq, 20, 2);
    // staff
    ctx.fillStyle = "#caa24a"; ctx.fillRect(x + 20, y - 18, 2, 30); ctx.fillStyle = "#ff5e89"; ctx.fillRect(x + 18, y - 22, 6, 6); ctx.fillStyle = "#fff"; ctx.fillRect(x + 20, y - 20, 2, 2);
    drawFace(ctx, x, y - 4, expr, blink, e.telegraph > 0 ? "#ff2b2b" : "#1a0608");
  } else if (e.boss && dungeon === 3) {
    const sq = 1 + Math.sin(e.anim * 3) * 0.05; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 17, y - 14 * sq, 34, 24 * sq); ctx.fillStyle = flash ? "#fff" : "#e7629a"; ctx.fillRect(x - 15, y - 12 * sq, 30, 20 * sq); ctx.fillStyle = "#ff9ec4"; ctx.fillRect(x - 12, y - 10 * sq, 10, 6); ctx.fillStyle = "#b23e74"; ctx.fillRect(x + 4, y + 2, 10, 6);
    ctx.fillStyle = "#ffcf4a"; ctx.fillRect(x - 10, y - 19 * sq, 20, 5); ctx.fillRect(x - 10, y - 22 * sq, 3, 4); ctx.fillRect(x - 2, y - 23 * sq, 4, 5); ctx.fillRect(x + 7, y - 22 * sq, 3, 4); ctx.fillStyle = "#e23b7a"; ctx.fillRect(x - 2, y - 21 * sq, 4, 2);
    ctx.fillStyle = "#caa24a"; ctx.fillRect(x + 14, y - 8, 2, 16); ctx.fillStyle = "#ff5e89"; ctx.fillRect(x + 12, y - 14, 6, 6); ctx.fillStyle = "#fff"; ctx.fillRect(x + 14, y - 12, 2, 2);
    drawFace(ctx, x, y - 3, expr, blink, "#3a0f24");
  } else if (e.boss) {
    const sq = 1 + Math.sin(e.anim * 3) * 0.05; const colors = ["#9a542d", "#e8bf4a", "#55afd6", "#df65bd"];
    ctx.fillStyle = "#10141a"; ctx.fillRect(x - 17, y - 14 * sq, 34, 26 * sq); ctx.fillStyle = flash ? "#fff" : colors[dungeon]; ctx.fillRect(x - 15, y - 12 * sq, 30, 22 * sq);
    ctx.fillStyle = dungeon === 0 ? "#e7b34d" : dungeon === 1 ? "#ffe173" : "#6de0fa"; ctx.fillRect(x - 12, y - 16 * sq, 24, 5);
    if (dungeon === 0) { ctx.fillStyle = "#efe4c4"; ctx.fillRect(x - 8, y - 15 * sq, 2, 2); ctx.fillRect(x, y - 15 * sq, 2, 2); ctx.fillRect(x + 6, y - 15 * sq, 2, 2); ctx.fillStyle = "#73a84c"; ctx.fillRect(x - 12, y - 2, 24, 3); }
    if (dungeon === 1) { ctx.fillStyle = "#c79020"; ctx.fillRect(x - 8, y - 6, 4, 4); ctx.fillRect(x + 4, y - 2, 5, 5); ctx.fillRect(x - 2, y + 2, 3, 3); }
    if (dungeon === 2) { ctx.fillStyle = "#9af0ff"; ctx.globalAlpha = 0.6; ctx.fillRect(x - 10, y - 8, 3, 3); ctx.fillRect(x + 6, y - 4, 3, 3); ctx.globalAlpha = 1; }
    drawFace(ctx, x, y - 4, expr, blink, e.telegraph > 0 ? "#ff2b2b" : "#17161b");
    if (e.phase >= 2) { ctx.fillStyle = "#ff5b5b"; ctx.fillRect(x - 11, y - 7, 8, 2); ctx.fillRect(x + 3, y - 7, 8, 2); }
  } else if (e.type === "candy") {
    const sq = 1 + Math.sin(e.anim * 5) * 0.1; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 9, y - 8 * sq, 18, 14 * sq); ctx.fillStyle = flash ? "#fff" : "#e7629a"; ctx.fillRect(x - 8, y - 7 * sq, 16, 12 * sq); ctx.fillStyle = "#ff9ec4"; ctx.fillRect(x - 6, y - 6 * sq, 6, 3);
    ctx.fillStyle = "#ff7fb0"; ctx.fillRect(x + 3, y - 11, 5, 4); ctx.fillStyle = "#c24d80"; ctx.fillRect(x + 1, y - 10, 2, 2); ctx.fillRect(x + 8, y - 10, 2, 2);
    drawFace(ctx, x, y - 2, expr, blink, "#3a0f24");
  } else if (e.type === "spiderFry") {
    // crispy-fry legs radiating
    ctx.fillStyle = "#ffd44b"; for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2 + Math.sin(e.anim * 6 + i) * 0.2; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(6, -1, 9, 2); ctx.restore(); }
    ctx.fillStyle = "#10141a"; ctx.fillRect(x - 8, y - 7, 16, 14); ctx.fillStyle = flash ? "#fff" : "#d44235"; ctx.fillRect(x - 7, y - 6, 14, 12); ctx.fillStyle = "#a8281f"; ctx.fillRect(x - 7, y + 3, 14, 3);
    drawFace(ctx, x, y - 1, expr, blink, "#2a0a0a");
  } else if (e.type === "patty") {
    const sq = 1 + Math.sin(e.anim * 3) * 0.08; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 11, y - 6 * sq, 22, 13 * sq); ctx.fillStyle = flash ? "#fff" : "#7a3a18"; ctx.fillRect(x - 10, y - 5 * sq, 20, 11 * sq); ctx.fillStyle = "#5a2810"; ctx.fillRect(x - 10, y + 2, 20, 3);
    // oil sheen
    ctx.fillStyle = "#e0c070"; ctx.globalAlpha = 0.5; ctx.fillRect(x - 7, y - 4 * sq, 4, 1); ctx.fillRect(x + 2, y - 2 * sq, 5, 1); ctx.globalAlpha = 1;
    ctx.fillStyle = "#efe4c4"; ctx.fillRect(x - 6, y - 5 * sq, 1, 1); ctx.fillRect(x + 4, y - 4 * sq, 1, 1);
    drawFace(ctx, x, y - 1, expr, blink, "#2a0a0a");
  } else if (e.type === "cheeseBlob") {
    const sq = 1 + Math.sin(e.anim * 4) * 0.14; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 10, y - 7 * sq, 20, 14 * sq); ctx.fillStyle = flash ? "#fff" : "#f2d77b"; ctx.fillRect(x - 9, y - 6 * sq, 18, 12 * sq); ctx.fillStyle = "#d8b24a"; ctx.fillRect(x - 6, y - 3 * sq, 3, 3); ctx.fillRect(x + 2, y - 1 * sq, 4, 4); ctx.fillRect(x - 2, y + 2, 2, 2);
    // drool
    ctx.fillStyle = "#fff2a0"; ctx.fillRect(x - 1, y + 4, 1, 3 + Math.floor(Math.sin(e.anim * 5) * 1 + 1));
    drawFace(ctx, x, y - 2, expr, blink, "#5a3a18");
  } else if (e.type === "slime") {
    const sq = 1 + Math.sin(e.anim * 6) * 0.12; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 8, y - 5 * sq, 16, 12 * sq); ctx.fillStyle = flash ? "#fff" : "#a85b32"; ctx.fillRect(x - 7, y - 4 * sq, 14, 10 * sq); ctx.fillStyle = "#e5a04b"; ctx.fillRect(x - 6, y - 7 * sq, 12, 4); ctx.fillStyle = "#73a84c"; ctx.fillRect(x - 5, y - 3, 10, 2); drawFace(ctx, x, y + 1, expr, blink);
  } else if (e.type === "fry") {
    const hop = Math.abs(Math.sin(e.anim * 8)) * 2; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 7, y - 3 - hop, 14, 12); ctx.fillStyle = "#d44235"; ctx.fillRect(x - 6, y - 2 - hop, 12, 10); ctx.fillStyle = flash ? "#fff" : "#ffd44b"; for (let i = -5; i <= 5; i += 4) ctx.fillRect(x + i, y - 9 - hop - Math.abs(i % 3), 3, 10); drawFace(ctx, x, y + 1 - hop, expr, blink);
  } else if (e.type === "pizza") {
    ctx.fillStyle = "#10141a"; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x - 12, y + 9); ctx.lineTo(x + 12, y + 9); ctx.fill(); ctx.fillStyle = flash ? "#fff" : "#e7b24b"; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x - 11, y + 8); ctx.lineTo(x + 11, y + 8); ctx.fill(); ctx.fillStyle = "#dc4f43"; ctx.fillRect(x - 4, y - 1, 4, 4); ctx.fillRect(x + 3, y + 3, 3, 3); drawFace(ctx, x, y + 4, expr, blink);
  } else if (e.type === "bat") {
    const flap = Math.sin(e.anim * 18) > 0 ? 2 : 0; ctx.fillStyle = "#10141a"; ctx.fillRect(x - 6, y - 5, 12, 11); ctx.fillRect(x - 12, y - 7 - flap, 7, 6); ctx.fillRect(x + 5, y - 7 - flap, 7, 6); ctx.fillStyle = flash ? "#fff" : "#7bd1dc"; ctx.fillRect(x - 5, y - 4, 10, 9); ctx.fillRect(x - 11, y - 6 - flap, 6, 5); ctx.fillRect(x + 5, y - 6 - flap, 6, 5); drawFace(ctx, x, y - 1, expr, blink, "#24334c");
  } else if (e.type === "donut") {
    ctx.fillStyle = "#10141a"; ctx.fillRect(x - 9, y - 8, 18, 16); ctx.fillStyle = flash ? "#fff" : "#d786a8"; ctx.fillRect(x - 8, y - 7, 16, 14); ctx.fillStyle = "#efb1cb"; ctx.fillRect(x - 6, y - 8, 12, 16); ctx.fillStyle = "#493043"; ctx.fillRect(x - 3, y - 3, 6, 6); drawFace(ctx, x, y - 2, expr, blink, "#5a3144");
  } else {
    ctx.fillStyle = "#10141a"; ctx.fillRect(x - 10, y - 6, 20, 12); ctx.fillStyle = flash ? "#fff" : "#cc553e"; ctx.fillRect(x - 9, y - 5, 18, 10); ctx.fillStyle = "#e7b06b"; ctx.fillRect(x - 7, y - 7, 14, 4); ctx.fillRect(x - 7, y + 5, 14, 4); drawFace(ctx, x, y - 2, expr, blink, "#25202a");
  }
  if (e.elite && !e.boss && !(e.elite && e.type === "patty")) { ctx.fillStyle = "#f6d75c"; ctx.fillRect(x - 7, y - e.radius - 6, 14, 2); ctx.fillRect(x - 5, y - e.radius - 8, 3, 3); ctx.fillRect(x + 2, y - e.radius - 8, 3, 3); }
  if (e.health < e.maxHealth && !e.boss && !dying) { ctx.fillStyle = "#24191e"; ctx.fillRect(x - 8, y - e.radius - 4, 16, 2); ctx.fillStyle = "#ee655a"; ctx.fillRect(x - 8, y - e.radius - 4, Math.ceil(16 * clamp(e.health / e.maxHealth, 0, 1)), 2); }
  ctx.restore();
}

function drawWeaponOverlay(ctx: CanvasRenderingContext2D, p: Player, x: number, y: number) {
  if (p.attackAnim <= 0 && p.weapon === "fists") return;
  if (p.attackAnim <= 0) { ctx.save(); ctx.translate(x - 5, y + 2); ctx.rotate(-0.5); if (p.weapon === "carrot") { ctx.fillStyle = "#f38b34"; ctx.fillRect(0, 0, 10, 3); } else if (p.weapon === "broccoli") { ctx.fillStyle = "#3e823b"; ctx.fillRect(0, 0, 4, 8); } else if (p.weapon === "corn") { ctx.fillStyle = "#8f6a3d"; ctx.fillRect(0, 0, 14, 2); } else if (p.weapon === "garlic") { ctx.fillStyle = "#eee3c0"; ctx.fillRect(0, 0, 5, 4); } else if (p.weapon === "pea") { ctx.fillStyle = "#4f8f3a"; ctx.fillRect(0, 0, 8, 3); } ctx.restore(); return; }
  const reach = p.weapon === "corn" ? 27 : p.weapon === "broccoli" ? 20 : 17; const fx = x + Math.cos(p.facing) * reach, fy = y + Math.sin(p.facing) * reach;
  ctx.save(); ctx.translate(fx, fy); ctx.rotate(p.facing);
  if (p.weapon === "carrot") { ctx.fillStyle = "#f38b34"; ctx.fillRect(-2, -3, 18, 6); ctx.fillStyle = "#76bf4d"; ctx.fillRect(-6, -4, 5, 8); }
  else if (p.weapon === "broccoli") { ctx.fillStyle = "#68a943"; ctx.fillRect(-12, -2, 16, 4); ctx.fillStyle = "#3e823b"; ctx.fillRect(2, -8, 11, 16); ctx.fillStyle = "#79c64b"; ctx.fillRect(6, -10, 8, 6); }
  else if (p.weapon === "corn") { ctx.fillStyle = "#8f6a3d"; ctx.fillRect(-8, -1, 34, 3); ctx.fillStyle = "#ffd652"; ctx.fillRect(19, -3, 10, 7); }
  else if (p.weapon === "garlic") { ctx.fillStyle = "#eee3c0"; ctx.fillRect(-2, -3, 8, 6); ctx.fillStyle = "#c9b88a"; ctx.fillRect(0, -2, 4, 4); }
  else if (p.weapon === "pea") { ctx.fillStyle = "#4f8f3a"; ctx.fillRect(-2, -2, 12, 4); ctx.fillStyle = "#90e85f"; ctx.fillRect(8, -3, 4, 6); }
  else { ctx.fillStyle = "#f7d0a0"; ctx.fillRect(2, -4, 9, 8); ctx.fillStyle = "#fff4d0"; ctx.fillRect(8, -3, 5, 6); }
  ctx.restore();
}

function drawSwingArc(ctx: CanvasRenderingContext2D, p: Player, x: number, y: number) {
  if (p.attackAnim <= 0 || p.weapon === "pea" || p.weapon === "garlic") return;
  const dur = p.weapon === "broccoli" ? 0.28 : 0.18; const t = 1 - p.attackAnim / dur; const radius = p.weapon === "corn" ? 30 : p.weapon === "broccoli" ? 24 : p.weapon === "carrot" ? 22 : 16; const arc = p.weapon === "corn" ? 0.7 : p.weapon === "fists" ? 1.4 : 2.1; const start = p.facing - arc / 2 + t * arc * 0.4;
  ctx.save(); ctx.globalAlpha = (1 - t) * 0.7; ctx.strokeStyle = p.weapon === "broccoli" ? "#bff08a" : p.weapon === "carrot" ? "#ffd6a0" : "#fff"; ctx.lineWidth = p.weapon === "broccoli" ? 4 : 2; ctx.beginPath(); ctx.arc(x, y, radius, start, start + arc * (0.4 + t * 0.6)); ctx.stroke(); ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: Player) {
  const x = Math.round(p.x), y = Math.round(p.y); const flicker = p.invulnerable > 0 && Math.floor(p.invulnerable * 22) % 2 === 0; const facingLeft = Math.cos(p.facing) < 0;
  for (const g of p.trail) drawPlayerSprite(ctx, g.x, g.y, { facingLeft: g.facingLeft, vertical: g.vertical, pose: "dash", t: 0, frame: 0, alpha: g.life * 1.6 });
  if (flicker) ctx.globalAlpha = 0.4;
  const poseT = POSE_DURATION[p.pose] ? clamp(p.poseTime / POSE_DURATION[p.pose]!, 0, 1) : (p.poseTime * POSE_FPS[p.pose]) % 1;
  drawPlayerSprite(ctx, x, y, { facingLeft, vertical: p.vertical, pose: p.pose, t: poseT, frame: p.frame, flash: p.hurt > 0.12 }); ctx.globalAlpha = 1;
  drawWeaponOverlay(ctx, p, x, y); drawSwingArc(ctx, p, x, y);
  if (p.swapFlash > 0) { ctx.globalAlpha = p.swapFlash; ctx.fillStyle = "#bfe8ff"; ctx.fillRect(x - 9, y - 14, 18, 22); ctx.globalAlpha = 1; }
}

function drawRoom(engine: Engine) {
  const { ctx } = engine; const pal = paletteFor(engine.dungeon, engine.phase === "tutorial");
  ctx.fillStyle = "#05080a"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawWalls(ctx, pal, engine.features); drawFloor(ctx, pal); drawDoors(ctx, pal, getDoors(engine), engine.elapsed); drawLandmarks(ctx, pal, engine.features, engine.elapsed); drawDecorations(ctx, engine, engine.elapsed);
  if (engine.phase === "dungeon") {
    if (engine.roomType === "Shop") drawMerchant(ctx, engine.elapsed, engine.dungeon);
    if (engine.roomType === "Event room") drawAltar(ctx, engine.elapsed, nodeOf(engine).altarUsed);
    if (engine.notePresent) { ctx.fillStyle = "#66452f"; ctx.fillRect(102, 48, 20, 22); ctx.fillStyle = engine.noteRead ? "#b39c75" : "#f5e4ad"; ctx.fillRect(106, 52, 12, 14); ctx.fillStyle = "#9b7950"; ctx.fillRect(108, 55, 8, 1); ctx.fillRect(108, 58, 6, 1); ctx.fillRect(108, 61, 7, 1); }
  }
}

function draw(engine: Engine, settings: GameSettings) {
  const { ctx } = engine; ctx.save();
  const shake = settings.screenShake && !settings.reducedMotion ? engine.shake : 0; if (shake > 0) ctx.translate(Math.round((engine.random() - 0.5) * shake), Math.round((engine.random() - 0.5) * shake));
  drawRoom(engine);
  for (const pk of engine.pickups) drawPickup(ctx, pk);
  for (const pr of engine.projectiles) { const x = Math.round(pr.x), y = Math.round(pr.y); ctx.fillStyle = pr.color; ctx.fillRect(x - pr.radius, y - pr.radius, pr.radius * 2, pr.radius * 2); ctx.globalAlpha = 0.35; ctx.fillRect(x - pr.vx * 0.025 - 2, y - pr.vy * 0.025 - 2, 4, 4); ctx.globalAlpha = 1; if (pr.friendly) { ctx.fillStyle = "#fff"; ctx.fillRect(x - 1, y - 1, 2, 2); } }
  for (const e of engine.enemies) drawEnemy(ctx, e, engine.elapsed, engine.dungeon);
  drawPlayer(ctx, engine.player);
  for (const pt of engine.particles) { ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1); if (pt.ring) { ctx.strokeStyle = pt.color; ctx.lineWidth = 1; ctx.strokeRect(Math.round(pt.x - pt.ring / 2), Math.round(pt.y - pt.ring / 2), pt.ring, pt.ring); } else if (pt.text) pixelText(ctx, pt.text, Math.round(pt.x), Math.round(pt.y), pt.color, 6, "center"); else { ctx.fillStyle = pt.color; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size); } }
  ctx.globalAlpha = 1;
  drawLighting(ctx, paletteFor(engine.dungeon, engine.phase === "tutorial"), engine.features, engine.player.x, engine.player.y, engine.elapsed, settings.reducedMotion);
  const boss = engine.enemies.find((e) => e.boss && !e.dead);
  if (boss) { pixelText(ctx, boss.label.toUpperCase(), WIDTH / 2, 17, "#fff1cd", 7, "center"); ctx.fillStyle = "#1d1118"; ctx.fillRect(145, 23, 190, 5); ctx.fillStyle = "#c63e4a"; ctx.fillRect(147, 24, 186 * clamp(boss.health / boss.maxHealth, 0, 1), 3); ctx.fillStyle = "#ff8c64"; ctx.fillRect(147, 24, 186 * clamp(boss.health / boss.maxHealth, 0, 1), 1); }
  if (engine.roomAge < 1.5 && engine.phase === "dungeon") { const a = clamp(1 - Math.abs(engine.roomAge - 0.65) / 0.65, 0, 1); ctx.globalAlpha = a; pixelText(ctx, `${DUNGEONS[engine.dungeon].short}  //  ${engine.roomType.toUpperCase()}`, WIDTH / 2, HEIGHT / 2 - 30, "#f5f0c9", 10, "center"); ctx.globalAlpha = 1; }
  if (engine.phase === "dungeon" && engine.roomCleared && !engine.enemies.some((e) => !e.dead)) pixelText(ctx, "ROOM CLEAR", WIDTH / 2, 47, DUNGEONS[engine.dungeon].accent, 8, "center");
  if (engine.phase === "tutorial") pixelText(ctx, "APPLE FOREST TRAINING GROUNDS", WIDTH / 2, 47, TUTORIAL_THEME.accent, 7, "center");
  const vg = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 80, WIDTH / 2, HEIGHT / 2, 290); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (engine.levelUpFx > 0) { ctx.globalAlpha = engine.levelUpFx * 0.4; ctx.fillStyle = "#fff4b8"; ctx.fillRect(0, 0, WIDTH, HEIGHT); ctx.globalAlpha = 1; }
  if (engine.transition > 0) { ctx.fillStyle = `rgba(4,12,9,${engine.transition})`; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
  if (engine.slowmo > 0) { ctx.globalAlpha = 0.12; ctx.fillStyle = "#ffe9a0"; ctx.fillRect(0, 0, WIDTH, HEIGHT); ctx.globalAlpha = 1; }
  ctx.restore();
}

export const GameCanvas = forwardRef<GameHandle, Props>(function GameCanvas(props, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null); const engineRef = useRef<Engine | null>(null); const propsRef = useRef(props); propsRef.current = props; const joystickRef = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    choose(id: string) {
      const e = engineRef.current; if (!e || !e.modal || e.modal.type === "note" || e.modal.type === "quiz") return;
      const c = e.currentChoices.find((i) => i.id === id); if (!c) return;
      if (e.modal.type === "shop") { const idx = e.shopChoices.findIndex((x) => x.id === id); if (idx < 0 || e.shopSold.includes(idx)) return; if (c.cost && e.player.gold < c.cost) return; if (c.cost) e.player.gold -= c.cost; applyUpgrade(e, id, propsRef.current.audio); e.shopSold = [...e.shopSold, idx]; e.modal = { ...e.modal, sold: [...e.shopSold] }; propsRef.current.onModal(e.modal); propsRef.current.onSave(makeSave(e)); propsRef.current.onHud(buildHud(e)); return; }
      if (c.cost && e.player.gold < c.cost) return; if (c.cost) e.player.gold -= c.cost; applyUpgrade(e, id, propsRef.current.audio); e.modal = null; e.paused = false; propsRef.current.onModal(null); propsRef.current.onSave(makeSave(e)); propsRef.current.onHud(buildHud(e));
    },
    discard() { const e = engineRef.current; if (!e || !e.modal || e.modal.type !== "level") return; const r = getDiscardReward(e.random); if (r.type === "xp") e.player.xp += r.amount; else e.player.gold += r.amount; e.particles.push({ x: e.player.x, y: e.player.y - 12, vx: 0, vy: -16, life: 0.8, maxLife: 0.8, color: r.type === "xp" ? "#74d7bd" : "#ffd45c", size: 1, gravity: 0, text: r.label }); propsRef.current.audio.sfx("discard"); e.modal = null; e.paused = false; propsRef.current.onModal(null); propsRef.current.onSave(makeSave(e)); propsRef.current.onHud(buildHud(e)); },
    closeNote() { const e = engineRef.current; if (!e || e.ended) return; e.modal = null; e.paused = false; propsRef.current.onModal(null); },
    claimChest() { const e = engineRef.current; if (!e || !e.modal || e.modal.type !== "chest") return; if (e.modal.kind === "gold") { e.player.gold += e.modal.amount ?? 0; e.player.score += (e.modal.amount ?? 0) * 4; propsRef.current.audio.sfx("coin"); } else if (e.modal.choice) applyUpgrade(e, e.modal.choice.id, propsRef.current.audio); e.modal = null; e.paused = false; propsRef.current.onModal(null); propsRef.current.onSave(makeSave(e)); propsRef.current.onHud(buildHud(e)); },
    submitQuiz(index: number) {
      const e = engineRef.current; if (!e || !e.modal || e.modal.type !== "quiz" || e.modal.answered) return;
      const correct = index === e.modal.correct; const node = nodeOf(e); node.altarUsed = true; e.usedAltars.add(e.current);
      e.modal = { ...e.modal, answered: true, picked: index };
      if (correct) { e.player.xp += 24; e.player.gold += 30; e.player.buffs.push("Altar blessing"); propsRef.current.audio.sfx("correct"); e.particles.push({ x: e.player.x, y: e.player.y - 12, vx: 0, vy: -16, life: 0.9, maxLife: 0.9, color: "#c8a8ff", size: 1, gravity: 0, text: "CORRECT  +24 XP  +30 G" }); }
      else { e.player.gold += 8; propsRef.current.audio.sfx("wrong"); e.particles.push({ x: e.player.x, y: e.player.y - 12, vx: 0, vy: -16, life: 0.9, maxLife: 0.9, color: "#ff9a9a", size: 1, gravity: 0, text: "Not quite  +8 G" }); }
      propsRef.current.onModal(e.modal);
      window.setTimeout(() => { if (engineRef.current === e) { e.modal = null; e.paused = false; propsRef.current.onModal(null); propsRef.current.onSave(makeSave(e)); propsRef.current.onHud(buildHud(e)); } }, 1100);
    },
    refreshShop() { const e = engineRef.current; if (!e || !e.modal || e.modal.type !== "shop") return; if (e.shopRefreshes <= 0) return; const cost = e.modal.refreshCost; if (e.player.gold < cost) return; e.player.gold -= cost; e.shopRefreshes -= 1; e.shopSold = []; e.shopChoices = getShopChoices(e.random, e.dungeon); e.currentChoices = e.shopChoices; e.modal = { ...e.modal, choices: e.shopChoices, refreshes: e.shopRefreshes, sold: [] }; propsRef.current.audio.sfx("refresh"); propsRef.current.onModal(e.modal); propsRef.current.onHud(buildHud(e)); },
    restart() { const canvas = canvasRef.current, cur = engineRef.current; if (!canvas || !cur) return; const fresh = createEngine(canvas, null, false); Object.assign(cur, fresh); engineRef.current = cur; bootstrap(cur, propsRef.current); },
    setPaused(paused: boolean) { const e = engineRef.current; if (!e || e.ended || e.modal) return; e.paused = paused; },
  }), []);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const engine = createEngine(canvas, props.initialSave, props.startInTutorial); engineRef.current = engine; bootstrap(engine, props); props.onDungeonChange(engine.dungeon);
    const toWorld = (ev: PointerEvent) => { const r = canvas.getBoundingClientRect(); engine.input.pointerX = ((ev.clientX - r.left) / r.width) * WIDTH; engine.input.pointerY = ((ev.clientY - r.top) / r.height) * HEIGHT; };
    const pMove = (ev: PointerEvent) => toWorld(ev); const pDown = (ev: PointerEvent) => { if (ev.pointerType !== "touch") { toWorld(ev); engine.input.pointerDown = true; } }; const pUp = () => { engine.input.pointerDown = false; };
    const kDown = (ev: KeyboardEvent) => { if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(ev.code)) ev.preventDefault(); if (ev.code === "ShiftLeft" || ev.code === "ShiftRight" || ev.code === "KeyK") engine.input.dashPressed = true; if (ev.code === "KeyE") engine.input.interactPressed = true; if (ev.code === "KeyQ") engine.input.swapPressed = true; if (ev.code === "KeyR") useSkill(engine, 0, propsRef.current.audio); if (ev.code === "KeyF") useSkill(engine, 1, propsRef.current.audio); if ((ev.code === "Escape" || ev.code === "KeyP") && !engine.modal && !engine.ended) { engine.paused = !engine.paused; propsRef.current.onPauseChange(engine.paused); } engine.input.keys.add(ev.code); };
    const kUp = (ev: KeyboardEvent) => engine.input.keys.delete(ev.code); const blur = () => { if (!engine.modal && !engine.ended) { engine.paused = true; propsRef.current.onPauseChange(true); } };
    canvas.addEventListener("pointermove", pMove); canvas.addEventListener("pointerdown", pDown); window.addEventListener("pointerup", pUp); window.addEventListener("keydown", kDown, { passive: false }); window.addEventListener("keyup", kUp); window.addEventListener("blur", blur);
    let raf = 0; const frame = (t: number) => { const raw = Math.min(0.033, (t - engine.lastTime) / 1000 || 0); engine.lastTime = t; const dt = raw * (engine.slowmo > 0 ? 0.4 : 1); if (engine.hitStop > 0) engine.hitStop -= raw; else update(engine, dt, propsRef.current); draw(engine, propsRef.current.settings); raf = requestAnimationFrame(frame); };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); canvas.removeEventListener("pointermove", pMove); canvas.removeEventListener("pointerdown", pDown); window.removeEventListener("pointerup", pUp); window.removeEventListener("keydown", kDown); window.removeEventListener("keyup", kUp); window.removeEventListener("blur", blur); engine.ended = true; engineRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const joy = (ev: React.PointerEvent<HTMLDivElement>) => { ev.preventDefault(); const e = engineRef.current, tgt = joystickRef.current; if (!e || !tgt) return; const r = tgt.getBoundingClientRect(); const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2); const l = Math.max(1, Math.hypot(dx, dy)); const a = Math.min(1, l / (r.width * 0.32)); e.input.touchX = (dx / l) * a; e.input.touchY = (dy / l) * a; tgt.style.setProperty("--stick-x", `${e.input.touchX * 20}px`); tgt.style.setProperty("--stick-y", `${e.input.touchY * 20}px`); };
  const joyEnd = (ev: React.PointerEvent<HTMLDivElement>) => { ev.currentTarget.releasePointerCapture?.(ev.pointerId); const e = engineRef.current; if (e) { e.input.touchX = 0; e.input.touchY = 0; } joystickRef.current?.style.setProperty("--stick-x", "0px"); joystickRef.current?.style.setProperty("--stick-y", "0px"); };
  return (<div className="game-canvas-wrap" aria-label="Vegie Knight game arena"><canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="game-canvas" /><div className="touch-controls" aria-label="Touch game controls"><div ref={joystickRef} className="touch-stick" onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); joy(ev); }} onPointerMove={(ev) => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) joy(ev); }} onPointerUp={joyEnd} onPointerCancel={joyEnd}><span /></div><div className="touch-actions"><button className="touch-button touch-interact" aria-label="Interact" onPointerDown={(ev) => { ev.preventDefault(); if (engineRef.current) engineRef.current.input.interactPressed = true; }}>READ</button><button className="touch-button touch-swap" aria-label="Swap weapon" onPointerDown={(ev) => { ev.preventDefault(); if (engineRef.current) engineRef.current.input.swapPressed = true; }}>SWAP</button><button className="touch-button touch-dash" aria-label="Dash" onPointerDown={(ev) => { ev.preventDefault(); if (engineRef.current) engineRef.current.input.dashPressed = true; }}>DASH</button><button className="touch-button touch-attack" aria-label="Attack" onPointerDown={(ev) => { ev.preventDefault(); if (engineRef.current) engineRef.current.input.pointerDown = true; }} onPointerUp={() => { if (engineRef.current) engineRef.current.input.pointerDown = false; }} onPointerCancel={() => { if (engineRef.current) engineRef.current.input.pointerDown = false; }}>HIT</button></div></div></div>);
});
