import { useEffect, useRef, useState } from "react";
import { PixelAudio, type TrackName } from "./game/audio";
import { DIFFICULTIES, DUNGEONS, RANDOM_NAMES, RARITY_COLORS, type DifficultyId } from "./game/data";
import { GameCanvas } from "./game/GameCanvas";
import { IntroSequence } from "./game/Intro";
import { OutroSequence } from "./game/Outro";
import type { GameHandle, GameSettings, HudState, LeaderboardEntry, ModalState, RunResult, RunSave } from "./game/types";

type Screen = "menu" | "name" | "intro" | "game" | "leaders" | "how" | "settings" | "credits";

const SAVE_KEY = "vegie-knight-save-v2";
const SCORES_KEY = "vegie-knight-scores-v2";
const SETTINGS_KEY = "vegie-knight-settings-v2";

const DEFAULT_SETTINGS: GameSettings = { music: 0.45, sound: 0.72, screenShake: true, reducedMotion: false, highContrast: false, playerName: "", difficulty: "garden" };

const EMPTY_HUD: HudState = {
  health: 100, maxHealth: 100, xp: 0, xpNext: 42, level: 1, gold: 0, crystals: 0, dungeon: 0, dungeonName: DUNGEONS[0].name,
  weapon: "Carrot Sword", weaponRarity: "Rare", weapons: [{ id: "carrot", rarity: "Rare" }], activeSlot: 0,
  score: 0, combo: 0, dashReady: 1, room: 0, roomTotal: 1, roomType: "Training Grounds", enemies: 0, buffs: [], interaction: null,
  tutorial: null, tutorialKey: null, levelUpFx: 0, phase: "tutorial", map: null, music: "", skills: [],
};

function loadJson<T>(key: string, fallback: T): T { try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } }
function formatTime(seconds: number) { const m = Math.floor(seconds / 60); const s = Math.floor(seconds % 60); return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`; }

type IconName = "play" | "continue" | "trophy" | "book" | "settings" | "credits" | "back" | "pause" | "expand" | "dice";
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    play: <path d="m8 5 11 7-11 7V5Z" />, continue: <><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8" /><path d="M4 4v4h4" /><path d="M12 8v5l3 2" /></>,
    trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4" /></>,
    book: <><path d="M4 5a3 3 0 0 1 3-1h5v15H7a3 3 0 0 0-3 1V5ZM20 5a3 3 0 0 0-3-1h-5v15h5a3 3 0 0 1 3 1V5Z" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A8 8 0 0 0 15 6l-.4-2.5h-4L10 6a8 8 0 0 0-1.5 1.1l-2.4-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1A8 8 0 0 0 10 18l.5 2.5h4L15 18a8 8 0 0 0 1.5-1.1l2.4 1 2-3.4L19 13a7 7 0 0 0 0-1Z" /></>,
    credits: <><circle cx="9" cy="8" r="3" /><path d="M3 19c.7-4 2.7-6 6-6s5.3 2 6 6M16 7h5M18.5 4.5v5" /></>,
    back: <><path d="m15 18-6-6 6-6" /><path d="M9 12h11" /></>, pause: <><path d="M9 5v14M15 5v14" /></>, expand: <><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" /></>,
    dice: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.4" fill="currentColor" /><circle cx="15" cy="15" r="1.4" fill="currentColor" /><circle cx="15" cy="9" r="1.4" fill="currentColor" /><circle cx="9" cy="15" r="1.4" fill="currentColor" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">{paths[name]}</svg>;
}

function CrystalIcon({ filled = true }: { filled?: boolean }) { return <svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1 18 8l-3 11-5 4-5-4L2 8l8-7Z" fill={filled ? "#79f6de" : "#263d3b"} stroke="#d7fff4" strokeWidth="1.5" />{filled && <path d="m10 3 2 6-2 10-2-10 2-6Z" fill="#edfffb" opacity=".8" />}</svg>; }

function CeleryPortrait() {
  return <svg viewBox="0 0 40 48" className="dialogue-portrait" shapeRendering="crispEdges" aria-hidden="true"><rect width="40" height="48" fill="#163322" /><rect x="14" y="6" width="12" height="30" fill="#7fc24f" /><rect x="17" y="4" width="3" height="34" fill="#b7e88a" /><rect x="22" y="6" width="3" height="28" fill="#5a9c3c" /><rect x="10" y="10" width="5" height="18" fill="#69b044" /><rect x="25" y="10" width="5" height="18" fill="#69b044" /><rect x="15" y="14" width="3" height="3" fill="#1a2a1c" /><rect x="22" y="14" width="3" height="3" fill="#1a2a1c" /><rect x="17" y="20" width="6" height="2" fill="#2a4024" /><rect x="12" y="34" width="16" height="10" fill="#efe2b9" /><rect x="12" y="38" width="16" height="3" fill="#ec3742" /></svg>;
}

function Typewriter({ text, speed = 22, onDone }: { text: string; speed?: number; onDone?: () => void }) {
  const [count, setCount] = useState(0);
  useEffect(() => { setCount(0); const id = window.setInterval(() => setCount((c) => { if (c >= text.length) { window.clearInterval(id); onDone?.(); return c; } return c + 1; }), speed); return () => window.clearInterval(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [text]);
  return <>{text.slice(0, count)}<span className="caret">{count < text.length ? "_" : ""}</span></>;
}

function HeroScene() {
  return (<div className="hero-scene" aria-hidden="true"><div className="hero-sun" /><svg className="hero-landscape" viewBox="0 0 1000 680" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#194b4b" /><stop offset="1" stopColor="#102d2c" /></linearGradient><linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#4c9d4d" /><stop offset="1" stopColor="#245936" /></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="8" /></filter></defs><rect width="1000" height="680" fill="url(#sky)" /><path d="M0 430 100 355l75 35 130-115 110 92 95-67 120 87 110-97 130 100 130-70v360H0Z" fill="#173e33" /><path d="M0 470 145 390l90 45 155-100 126 95 140-80 122 76 125-50 97 73v231H0Z" fill="url(#hill)" /><path d="M0 545c170-80 310-75 480 0 180 80 330 50 520-25v160H0Z" fill="#173f2c" /><g opacity=".55" fill="#87d361"><rect x="82" y="404" width="12" height="142" /><rect x="53" y="414" width="72" height="19" /><rect x="63" y="385" width="52" height="29" /><rect x="824" y="395" width="15" height="155" /><rect x="787" y="418" width="88" height="22" /><rect x="801" y="382" width="61" height="36" /></g><g className="hero-crystal"><path d="m747 165 34 31-12 53-22 22-24-22-10-53 34-31Z" fill="#7df9e2" opacity=".22" filter="url(#glow)" /><path d="m747 174 24 23-9 43-15 20-16-20-8-43 24-23Z" fill="#70e4ce" stroke="#e0fff8" strokeWidth="5" /><path d="m747 179 6 22-6 49-7-49 7-22Z" fill="#efffff" /></g><g className="leaf-drift" fill="#8ed45b"><rect x="130" y="170" width="15" height="7" /><rect x="603" y="125" width="13" height="6" /><rect x="873" y="253" width="16" height="7" /></g><g className="knight-hero" transform="translate(590 346)"><ellipse cx="0" cy="235" rx="108" ry="24" fill="#0d291f" opacity=".7" /><path d="M-20 20c-13-39 4-63 20-78 3 32 20 49 19 78Z" fill="#50aa4b" stroke="#173b2a" strokeWidth="9" /><path d="M-23 14c-42-18-50-47-45-70 24 23 54 18 69 57Z" fill="#82d457" stroke="#173b2a" strokeWidth="9" /><path d="M18 15c26-39 59-45 80-37-31 15-35 45-72 56Z" fill="#65be4a" stroke="#173b2a" strokeWidth="9" /><path d="M-69 65c0-56 29-78 72-78 43 0 74 24 74 78v39c0 44-30 73-74 73-43 0-72-29-72-73Z" fill="#17a8e2" stroke="#0a2632" strokeWidth="12" /><path d="M-54 61c18-25 93-25 117 0v18H-54Z" fill="#5fdcf6" /><rect x="-40" y="79" width="20" height="21" fill="#f2ffff" /><rect x="28" y="79" width="20" height="21" fill="#f2ffff" /><rect x="-34" y="83" width="7" height="7" fill="#0a2632" /><rect x="34" y="83" width="7" height="7" fill="#0a2632" /><path d="M-84 158c45-22 133-19 174 2l-16 119H-67Z" fill="#1593d6" stroke="#0a2632" strokeWidth="12" /><path d="M-76 156c44 29 112 29 158 0l8 35c-57 28-119 24-174-2Z" fill="#ec3742" stroke="#0a2632" strokeWidth="9" /><path d="m-76 188-63 53-28-28 59-73Z" fill="#1593d6" stroke="#0a2632" strokeWidth="12" /><rect x="-172" y="203" width="47" height="42" rx="8" fill="#e8c98c" stroke="#0a2632" strokeWidth="11" /><path d="m84 177 72-41 18 31-67 60Z" fill="#1593d6" stroke="#0a2632" strokeWidth="12" /><path d="m148 153 80-112 28 20-74 117Z" fill="#f18a35" stroke="#0a2632" strokeWidth="11" /><path d="m226 44 35-35 2 42-21 19Z" fill="#73c552" stroke="#0a2632" strokeWidth="9" /><path d="M-49 271v64h45l9-62M31 274l8 61h46v-64" fill="#0c4d80" stroke="#0a2632" strokeWidth="13" /></g><g fill="#69bc50"><rect x="0" y="625" width="1000" height="55" /><rect x="0" y="615" width="1000" height="14" fill="#9bd55c" /></g></svg><div className="pixel-fireflies">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</div></div>);
}

function Brand({ compact = false }: { compact?: boolean }) { return <div className={`brand ${compact ? "brand-compact" : ""}`}><div className="brand-leaf"><span /><span /></div><div className="brand-word"><span>VEGIE</span><strong>KNIGHT</strong></div>{!compact && <p>Garden-born. Battle-ready.</p>}</div>; }
function PageHeader({ title, subtitle, onBack }: { title: string; subtitle: string; onBack: () => void }) { return <header className="page-header"><button className="back-button" onClick={onBack}><Icon name="back" /> <span>Back</span></button><div><span className="section-kicker">VEGIE KNIGHT ARCHIVES</span><h1>{title}</h1><p>{subtitle}</p></div><Brand compact /></header>; }

function Menu({ hasSave, onNavigate, onStart }: { hasSave: boolean; onNavigate: (s: Screen) => void; onStart: (resume: boolean) => void }) {
  const items: { label: string; detail: string; icon: IconName; action: () => void; disabled?: boolean }[] = [
    { label: "Play", detail: "Begin a new rescue", icon: "play", action: () => onStart(false) },
    { label: "Continue", detail: hasSave ? "Return to your last room" : "No expedition saved", icon: "continue", action: () => onStart(true), disabled: !hasSave },
    { label: "Top Players", detail: "Local hall of heroes", icon: "trophy", action: () => onNavigate("leaders") },
    { label: "How to Play", detail: "Controls and field guide", icon: "book", action: () => onNavigate("how") },
    { label: "Settings", detail: "Audio and accessibility", icon: "settings", action: () => onNavigate("settings") },
    { label: "Credits", detail: "Meet the gardener", icon: "credits", action: () => onNavigate("credits") },
  ];
  return <main className="menu-screen"><HeroScene /><div className="menu-shade" /><div className="menu-content"><Brand /><p className="menu-story">Five Healthy Crystals are gone. The kingdom is wilting. One small knight still has plenty of fight.</p><nav className="main-menu" aria-label="Main menu">{items.map((item, i) => <button key={item.label} onClick={item.action} disabled={item.disabled} className={i === 0 ? "menu-primary" : ""}><span className="menu-icon"><Icon name={item.icon} size={19} /></span><span className="menu-label">{item.label}<small>{item.detail}</small></span><span className="menu-arrow">&gt;</span></button>)}</nav></div><div className="menu-footer"><span>v1.2 GARDEN BUILD</span><span>Keyboard + touch + gamepad</span></div></main>;
}

function NameScreen({ settings, setSettings, onBack, onStart }: { settings: GameSettings; setSettings: (s: GameSettings) => void; onBack: () => void; onStart: () => void }) {
  const [name, setName] = useState(settings.playerName); const [difficulty, setDifficulty] = useState<DifficultyId>(settings.difficulty);
  const randomize = () => setName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
  const begin = () => { const trimmed = name.trim() || "Garden Hero"; setSettings({ ...settings, playerName: trimmed, difficulty }); onStart(); };
  return <main className="page-screen name-page"><PageHeader title="New Expedition" subtitle="Give your knight a name and choose how sharp the harvest will be." onBack={onBack} /><div className="name-card"><div className="name-portrait"><span className="np-leaf" /><span className="np-head"><i /><i /></span><span className="np-scarf" /><span className="np-body" /></div><label className="name-field"><span>YOUR NAME</span><div><input value={name} maxLength={18} placeholder="Garden Hero" onChange={(e) => setName(e.target.value.replace(/[^a-zA-Z0-9 _-]/g, ""))} /><button type="button" className="dice-button" onClick={randomize} aria-label="Random name"><Icon name="dice" size={16} /></button></div></label><div className="difficulty-row"><span className="section-kicker">DIFFICULTY</span><div className="difficulty-options">{DIFFICULTIES.map((d) => <button key={d.id} className={difficulty === d.id ? "on" : ""} onClick={() => setDifficulty(d.id)}><b>{d.name}</b><small>{d.detail}</small></button>)}</div></div><button className="pixel-button green name-begin" onClick={begin}>Begin the story</button></div></main>;
}

function Leaders({ entries, onBack }: { entries: LeaderboardEntry[]; onBack: () => void }) {
  return <main className="page-screen leaders-page"><PageHeader title="Top Players" subtitle="The finest defenders recorded on this device." onBack={onBack} /><section className="leader-board" aria-label="Local high scores"><div className="leader-head"><span>Rank / Hero</span><span>Score</span><span>Depth</span><span>Mode</span><span>Time</span></div>{entries.length === 0 ? <div className="empty-state"><div className="empty-crown">V</div><h2>The hall is waiting</h2><p>Complete an expedition or fall gloriously to record your first score.</p></div> : entries.slice(0, 10).map((entry, i) => <div className={`leader-row ${i < 3 ? `rank-${i + 1}` : ""}`} key={entry.id}><span className="leader-name"><b>{String(i + 1).padStart(2, "0")}</b><i>{entry.name.slice(0, 1).toUpperCase()}</i><span>{entry.name}<small>{entry.victory ? "KINGDOM SAVED" : new Date(entry.date).toLocaleDateString()}</small></span></span><strong>{entry.score.toLocaleString()}</strong><span>D{entry.dungeon} / L{entry.level} / {entry.crystals}/5</span><span className="mode-pill">{entry.difficulty === "spicy" ? "SPICY" : "GARDEN"}</span><span>{formatTime(entry.elapsed)}</span></div>)}</section><p className="page-footnote">Scores are stored locally in your browser.</p></main>;
}

function HowTo({ onBack }: { onBack: () => void }) {
  const controls = [["WASD / ARROWS", "Move"], ["MOUSE / J / SPACE", "Aim and attack"], ["SHIFT / K", "Dash through danger"], ["Q", "Swap carried weapons"], ["R / F", "Weapon skills"], ["E", "Read / talk / pray"], ["M", "Fullscreen map"], ["P / ESC", "Pause"]];
  return <main className="page-screen how-page"><PageHeader title="Field Guide" subtitle="Everything a new guardian needs to survive the first room." onBack={onBack} /><div className="guide-layout"><section className="guide-controls"><span className="section-kicker">CONTROLS</span><h2>Move fast. Hit first.</h2>{controls.map(([k, a]) => <div className="control-row" key={k}><kbd>{k}</kbd><span>{a}</span></div>)}</section><section className="guide-loop"><span className="section-kicker">THE GARDEN LOOP</span><h2>Grow stronger every room.</h2><ol><li><b>Clear</b><span>Defeat junk-food invaders and collect gold.</span></li><li><b>Choose</b><span>Level up, carry three weapons, and shape a build.</span></li><li><b>Recover</b><span>Beat each boss and claim its Healthy Crystal.</span></li></ol></section><section className="guide-tips"><span className="section-kicker">KNIGHT'S NOTES</span><h2>Three rules of survival.</h2><p>Dash grants a brief moment of invulnerability.</p><p>Your third carrot swing hits hardest. Keep the combo going.</p><p>Altars and chests reward the curious. Explore every door.</p></section></div></main>;
}

function SettingsPage({ settings, setSettings, onBack }: { settings: GameSettings; setSettings: (s: GameSettings) => void; onBack: () => void }) {
  const update = <K extends keyof GameSettings>(k: K, v: GameSettings[K]) => setSettings({ ...settings, [k]: v });
  return <main className="page-screen settings-page"><PageHeader title="Settings" subtitle="Tune the garden to play your way." onBack={onBack} /><div className="settings-list"><label className="name-setting"><span><b>Player name</b><small>Used in your local Hall of Heroes</small></span><input value={settings.playerName} maxLength={18} onChange={(e) => update("playerName", e.target.value.replace(/[^a-zA-Z0-9 _-]/g, ""))} /></label><label><span><b>Music</b><small>Adaptive 8-bit dungeon soundtrack</small></span><input type="range" min="0" max="1" step="0.01" value={settings.music} onChange={(e) => update("music", Number(e.target.value))} /><output>{Math.round(settings.music * 100)}%</output></label><label><span><b>Sound effects</b><small>Combat, pickups, UI, and boss cues</small></span><input type="range" min="0" max="1" step="0.01" value={settings.sound} onChange={(e) => update("sound", Number(e.target.value))} /><output>{Math.round(settings.sound * 100)}%</output></label><Toggle label="Screen shake" detail="Impact feedback during heavy hits" checked={settings.screenShake} onChange={(v) => update("screenShake", v)} /><Toggle label="Reduced motion" detail="Limits interface and camera movement" checked={settings.reducedMotion} onChange={(v) => update("reducedMotion", v)} /><Toggle label="High contrast" detail="Strengthens UI and arena separation" checked={settings.highContrast} onChange={(v) => update("highContrast", v)} /></div></main>;
}

function Toggle({ label, detail, checked, onChange }: { label: string; detail: string; checked: boolean; onChange: (v: boolean) => void }) { return <label><span><b>{label}</b><small>{detail}</small></span><button type="button" role="switch" aria-checked={checked} className={`toggle ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}><i /></button></label>; }

function Credits({ onBack }: { onBack: () => void }) {
  return <main className="page-screen credits-page"><PageHeader title="Credits" subtitle="Made with care, courage, and an unreasonable number of carrots." onBack={onBack} /><div className="credits-center"><div className="credits-knight"><span className="credit-leaf" /><span className="credit-head"><i /><i /></span><span className="credit-scarf" /><span className="credit-body" /></div><Brand /><p>Created by</p><h2>Niel Rose Barsalote</h2><div className="credits-rule" /><span>DESIGN / ART / CODE / SOUND</span><small>Thank you for protecting the Vegetable Kingdom.</small></div></main>;
}

const WEAPON_GLYPH: Record<string, string> = { fists: "F", carrot: "C", broccoli: "B", corn: "S", garlic: "G", pea: "P" };
const ROOM_LABEL: Record<string, string> = { "Enemy room": "ENEMY", "Elite room": "ELITE", "Treasure room": "TREASURE", "Healing room": "HEAL", Shop: "SHOP", "Secret garden": "SECRET", "Event room": "ALTAR", "Boss room": "BOSS", "Start room": "START" };

function Minimap({ hud }: { hud: HudState }) {
  if (!hud.map) return null; const step = 13, node = 11; const w = hud.map.cols * step, h = hud.map.rows * step;
  return <div className="minimap" style={{ width: w, height: h }} aria-label={`Dungeon map, ${hud.map.cells.length} rooms discovered`}>{hud.map.cells.map((c, i) => { const cx = c.x * step, cy = c.y * step; return <div key={i} className={`mm-cell ${c.state}`} style={{ left: cx, top: cy, width: node, height: node }}>{c.state === "boss" && <span>!</span>}{c.doors.e && <i className="mm-link e" />}{c.doors.s && <i className="mm-link s" />}</div>; })}</div>;
}

function FullscreenMap({ hud, onClose }: { hud: HudState; onClose: () => void }) {
  if (!hud.map) return null;
  return <div className="map-overlay" onClick={onClose}><div className="map-panel" onClick={(e) => e.stopPropagation()}><button className="back-button map-close" onClick={onClose}><Icon name="back" /></button><h2>{hud.dungeonName}</h2><p>Press M or click outside to close. Rooms reveal as you explore them.</p><div className="map-grid" style={{ gridTemplateColumns: `repeat(${hud.map!.cols}, 78px)` }}>{Array.from({ length: hud.map!.cols * hud.map!.rows }).map((_, i) => { const gx = i % hud.map!.cols, gy = (i / hud.map!.cols) | 0; const cell = hud.map!.cells.find((c) => c.x === gx && c.y === gy); if (!cell) return <div key={i} className="map-node empty" />; const label = cell.state === "boss" ? "BOSS" : cell.state === "current" ? "YOU" : cell.state === "known" ? "?" : (ROOM_LABEL[cell.type ?? ""] ?? ""); return <div key={i} className={`map-node ${cell.state} ${(cell.type ?? "").split(" ")[0].toLowerCase()}`}>{label}</div>; })}</div><div className="map-legend"><span><i className="map-node current" style={{ position: "static", width: 12, height: 12 }} /> YOU</span><span><i style={{ background: "#2f5238", borderColor: "#6fa058" }} /> EXPLORED</span><span><i style={{ borderStyle: "dashed" }} /> UNKNOWN</span><span><i style={{ background: "#7a2230", borderColor: "#ff8a8a" }} /> BOSS</span><span><i style={{ background: "#3a4a2a", borderColor: "#d8b24a" }} /> SHOP</span><span><i style={{ background: "#2a4a3a", borderColor: "#6fe0a0" }} /> HEAL</span></div></div></div>;
}

function GameHud({ hud, onPause, onFullscreen }: { hud: HudState; onPause: () => void; onFullscreen: () => void }) {
  const hp = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100)); const xp = Math.max(0, Math.min(100, (hud.xp / hud.xpNext) * 100));
  const slots = Array.from({ length: 3 }, (_, i) => hud.weapons[i]);
  return <div className="game-hud" aria-live="polite">
    <div className="hud-left"><div className="portrait"><span>V</span><b>{hud.level}</b></div><div className="vitals"><div className="health-line"><span>HP</span><div><i style={{ width: `${hp}%` }} /></div><b>{Math.ceil(hud.health)} / {hud.maxHealth}</b></div><div className="xp-line"><span>XP</span><div><i style={{ width: `${xp}%` }} /></div></div><div className="weapon-slots" aria-label="Carried weapons">{slots.map((w, i) => w ? <span key={i} className={`wslot ${i === hud.activeSlot ? "active" : ""} rarity-${w.rarity.toLowerCase()}`} title={w.rarity}><b>{WEAPON_GLYPH[w.id]}</b><small>{i + 1}</small></span> : <span key={i} className="wslot empty"><b>&middot;</b><small>{i + 1}</small></span>)}<em>Q swap</em></div></div></div>
    <div className="hud-location"><span>{hud.phase === "tutorial" ? "TRAINING" : `DUNGEON ${hud.dungeon} / ROOM ${hud.room}`}</span><strong>{hud.dungeonName}</strong><small>{hud.roomType}{hud.phase === "dungeon" && hud.enemies > 0 ? ` / ${hud.enemies} remaining` : ""}</small></div>
    <div className="hud-right"><div className="hud-currency"><span className="coin-glyph">G</span><b>{hud.gold}</b><span className="mini-crystal"><CrystalIcon /></span><b>{hud.crystals}/5</b><strong>{hud.score.toLocaleString()}</strong></div>{hud.phase === "dungeon" && <Minimap hud={hud} />}<div className="hud-tools"><button onClick={onFullscreen} aria-label="Fullscreen"><Icon name="expand" size={17} /></button><button onClick={onPause} aria-label="Pause"><Icon name="pause" size={17} /></button></div>{hud.buffs.length > 0 && <div className="buff-row">{hud.buffs.map((b, i) => <span key={i} title={b.name}>{b.name.slice(0, 3).toUpperCase()}{b.count > 1 && <b>&times;{b.count}</b>}</span>)}</div>}</div>
    {hud.combo > 1 && <div className="combo-readout"><strong>{hud.combo}X</strong><span>COMBO</span></div>}
    <div className="dash-meter"><span>DASH</span><i><b style={{ width: `${hud.dashReady * 100}%` }} /></i></div>
    {hud.skills.length > 0 && <div className="skill-chips">{hud.skills.map((s, i) => <div key={i} className={`skill-chip ${s.cd <= 0 ? "ready" : ""}`} title={`${s.name} (${s.key})`}>{s.key}{s.cd > 0 && <div className="cd-fill" style={{ height: `${(s.cd / s.max) * 100}%` }} />}<small>{s.cd > 0 ? Math.ceil(s.cd) : ""}</small></div>)}</div>}
    {hud.interaction && <div className="interaction-prompt">{hud.interaction}</div>}
    {hud.tutorial && <div className="tutorial-prompt"><span className="tp-key">{hud.tutorialKey}</span><span className="tp-text">{hud.tutorial}</span></div>}
    {hud.levelUpFx > 0 && <div className="levelup-flash" style={{ opacity: hud.levelUpFx }}><strong>LEVEL {hud.level}</strong><span>the garden answers</span></div>}
  </div>;
}

function ChoiceModal({ modal, gold, onChoose, onDiscard, onClose, onRefresh, onClaimChest, onQuiz }: { modal: Exclude<ModalState, null>; gold: number; onChoose: (id: string) => void; onDiscard: () => void; onClose: () => void; onRefresh: () => void; onClaimChest: () => void; onQuiz: (i: number) => void }) {
  if (modal.type === "note") return <div className="overlay veil"><div className="note-modal"><span className="note-pin" /><CeleryPortrait /><span className="section-kicker">HEALTHY HABIT</span><h2>{modal.title}</h2><p>&ldquo;<Typewriter text={modal.message} />&rdquo;</p><button className="pixel-button green" onClick={onClose}>Remember this</button></div></div>;
  if (modal.type === "chest") { const rar = modal.rarity.toLowerCase(); return <div className="overlay veil"><div className={`chest-reveal ${rar}`}><div className="chest-glow" /><div className="chest-art"><span className="lid" /><span className="box" /><span className="lock" /></div><span className="section-kicker">{modal.rarity} CHEST</span><h3>{modal.kind === "gold" ? "A shower of coins!" : "A gift from the garden!"}</h3><div className="reward-line">{modal.kind === "gold" ? <><b>+{modal.amount}</b> gold</> : <><b>{modal.choice?.rarity}</b> &middot; {modal.choice?.name}<br /><small style={{ color: "#9bd35f" }}>{modal.choice?.description}</small></>}</div><button className="pixel-button green" onClick={onClaimChest}>Claim</button></div></div>; }
  if (modal.type === "quiz") return <div className="overlay veil"><div className="quiz-panel"><span className="section-kicker">NUTRITION ALTAR</span><h3>{modal.question}</h3><div className="quiz-opts">{modal.options.map((o, i) => { const cls = modal.answered ? (i === modal.correct ? "right" : i === modal.picked ? "wrong" : "") : ""; return <button key={i} className={cls} disabled={modal.answered} onClick={() => onQuiz(i)}>{o}</button>; })}</div>{modal.answered && <div className="quiz-result">{modal.picked === modal.correct ? "CORRECT! The altar blesses you." : "Not quite. The altar dims."}</div>}</div></div>;
  if (modal.type === "shop") return <div className="overlay veil choice-overlay"><div className="choice-heading"><span className="section-kicker">MERCHANT</span><h2>{modal.merchant}</h2><p>{modal.subtitle}</p></div><div className="shop-merchant-row"><div className="merchant-portrait"><span style={{ color: "#9bd35f", fontFamily: "var(--pixel)", fontSize: 18 }}>{modal.merchant.charAt(0)}</span></div><strong className="shop-wallet"><span>G</span> {gold}</strong></div><div className="shop-bar"><span className="section-kicker">REFRESHES LEFT: {modal.refreshes}</span><button className="refresh-btn" disabled={modal.refreshes <= 0 || gold < modal.refreshCost} onClick={onRefresh}>REFRESH &middot; {modal.refreshCost}G</button></div><div className="choice-list">{modal.choices.map((choice, i) => { const sold = modal.sold.includes(i); const disabled = sold || (choice.cost ?? 0) > gold; const ri = ["Common", "Rare", "Epic", "Legendary", "Mythic"].indexOf(choice.rarity); return <button key={choice.id} className={sold ? "sold" : ""} disabled={disabled} onClick={() => onChoose(choice.id)} style={{ "--rarity": RARITY_COLORS[ri] } as React.CSSProperties}><span className="choice-number">0{i + 1}</span><span className="choice-icon">{choice.icon}</span><span className="choice-rarity">{choice.rarity}</span><strong>{choice.name}</strong><p>{choice.description}</p>{choice.cost !== undefined && <b className="choice-cost">G {choice.cost}</b>}<i>SELECT</i>{sold && <span className="sold-tag">SOLD</span>}</button>; })}</div><button className="text-button" onClick={onClose}>Leave shop</button></div>;
  return <div className="overlay veil choice-overlay"><div className="choice-heading"><span className="section-kicker">GROW STRONGER</span><h2>{modal.title}</h2><p>{modal.subtitle}</p></div><div className="choice-list">{modal.choices.map((choice, i) => { const ri = ["Common", "Rare", "Epic", "Legendary", "Mythic"].indexOf(choice.rarity); return <button key={choice.id} onClick={() => onChoose(choice.id)} style={{ "--rarity": RARITY_COLORS[ri] } as React.CSSProperties}><span className="choice-number">0{i + 1}</span><span className="choice-icon">{choice.icon}</span><span className="choice-rarity">{choice.rarity}</span><strong>{choice.name}</strong><p>{choice.description}</p><i>SELECT</i></button>; })}</div><button className="discard-button" onClick={onDiscard}><span>DISCARD HAND</span><small>salvage a small reward instead</small></button></div>;
}

function PauseOverlay({ onResume, onRestart, onMenu }: { onResume: () => void; onRestart: () => void; onMenu: () => void }) { return <div className="overlay veil pause-overlay"><div className="pause-panel"><span className="section-kicker">EXPEDITION PAUSED</span><h2>Take a breath.</h2><p>The junk-food army will wait. Briefly.</p><button className="pixel-button green" onClick={onResume}>Resume</button><button className="pixel-button" onClick={onRestart}>Restart run</button><button className="text-button" onClick={onMenu}>Save and return to menu</button></div></div>; }

function ResultOverlay({ result, onRestart, onMenu }: { result: RunResult; onRestart: () => void; onMenu: () => void }) { return <div className={`overlay veil result-overlay ${result.victory ? "victory" : "defeat"}`}><div className="result-panel"><div className="result-emblem">{result.victory ? <CrystalIcon /> : "V"}</div><span className="section-kicker">{result.victory ? "THE KINGDOM BLOOMS AGAIN" : "THE GARDEN REMEMBERS"}</span><h2>{result.victory ? "Victory!" : "Wilted, not beaten."}</h2><p>{result.victory ? "All five Healthy Crystals have returned. The Junkfood King is no more." : "Every fallen leaf feeds the next run. Return stronger."}</p><div className="result-stats"><span><small>SCORE</small><b>{result.score.toLocaleString()}</b></span><span><small>TIME</small><b>{formatTime(result.elapsed)}</b></span><span><small>DEPTH</small><b>D{result.dungeon} / L{result.level}</b></span><span><small>CRYSTALS</small><b>{result.crystals} / 5</b></span></div><p className="result-mode">Difficulty: {result.difficulty === "spicy" ? "Spicy" : "Garden"}</p><button className="pixel-button green" onClick={onRestart}>Run again</button><button className="text-button" onClick={onMenu}>Return to title</button></div></div>; }

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [settings, setSettingsState] = useState<GameSettings>(() => ({ ...DEFAULT_SETTINGS, ...loadJson(SETTINGS_KEY, DEFAULT_SETTINGS) }));
  const [savedRun, setSavedRun] = useState<RunSave | null>(() => loadJson<RunSave | null>(SAVE_KEY, null));
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadJson<LeaderboardEntry[]>(SCORES_KEY, []));
  const [initialSave, setInitialSave] = useState<RunSave | null>(null);
  const [startInTutorial, setStartInTutorial] = useState(false);
  const [hud, setHud] = useState<HudState>(EMPTY_HUD);
  const [modal, setModal] = useState<ModalState>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [mapOpen, setMapOpen] = useState(false);
  const [outroDone, setOutroDone] = useState(false);
  const gameRef = useRef<GameHandle>(null);
  const audioRef = useRef<PixelAudio | null>(null);
  if (!audioRef.current) audioRef.current = new PixelAudio();
  const audio = audioRef.current;

  useEffect(() => { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); audio.setVolumes(settings.music, settings.sound); }, [settings, audio]);
  useEffect(() => { if (screen === "credits") audio.startTrack("credits"); else if (screen === "menu" || screen === "leaders" || screen === "how" || screen === "settings" || screen === "name") audio.startTrack("menu"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [screen]);
  useEffect(() => { if (screen === "game" && hud.music) audio.startTrack(hud.music as TrackName); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [hud.music, screen]);
  useEffect(() => {
    if (screen !== "game") return;
    const onKey = (e: KeyboardEvent) => { if (e.code === "KeyM" && !modal) { e.preventDefault(); setMapOpen((v) => { const nv = !v; gameRef.current?.setPaused(nv); if (nv) setPaused(true); return nv; }); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [screen, modal]);

  const navigate = (next: Screen) => { audio.sfx("ui"); setScreen(next); };
  const requestNewGame = () => { audio.sfx("ui"); setScreen("name"); };
  const beginFromName = () => { audio.sfx("ui"); setScreen("intro"); };
  const startFreshAfterIntro = () => { localStorage.removeItem(SAVE_KEY); setSavedRun(null); setInitialSave(null); setStartInTutorial(true); setHud(EMPTY_HUD); setModal(null); setPaused(false); setResult(null); setMapOpen(false); setOutroDone(false); setRunKey((k) => k + 1); setScreen("game"); };
  const resume = () => { audio.sfx("ui"); const run = savedRun; setInitialSave(run); setStartInTutorial(false); setHud(EMPTY_HUD); setModal(null); setPaused(false); setResult(null); setMapOpen(false); setOutroDone(false); setRunKey((k) => k + 1); setScreen("game"); };
  const restart = () => { localStorage.removeItem(SAVE_KEY); setSavedRun(null); setResult(null); setModal(null); setPaused(false); setStartInTutorial(false); setMapOpen(false); setOutroDone(false); gameRef.current?.restart(); };
  const returnToMenu = () => { setPaused(false); setModal(null); setResult(null); setHud(EMPTY_HUD); setMapOpen(false); setScreen("menu"); };
  const handleRunEnd = (r: RunResult) => { setResult(r); setOutroDone(false); localStorage.removeItem(SAVE_KEY); setSavedRun(null); const entry: LeaderboardEntry = { ...r, id: `${Date.now()}-${Math.random()}`, name: settings.playerName.trim() || "Garden Hero", date: Date.now() }; const next = [...leaderboard, entry].sort((a, b) => b.score - a.score || a.elapsed - b.elapsed).slice(0, 20); setLeaderboard(next); localStorage.setItem(SCORES_KEY, JSON.stringify(next)); };
  const togglePause = (v: boolean) => { setPaused(v); setMapOpen(false); gameRef.current?.setPaused(v); };
  const closeMap = () => { setMapOpen(false); gameRef.current?.setPaused(false); setPaused(false); };
  const fullscreen = () => { const el = document.querySelector(".game-shell"); if (!document.fullscreenElement) void el?.requestFullscreen?.(); else void document.exitFullscreen?.(); };

  const showOutro = result && result.victory && result.dungeon >= 5 && !outroDone;

  return <div className={`${settings.reducedMotion ? "reduce-motion" : ""} ${settings.highContrast ? "high-contrast" : ""}`}>
    {screen === "menu" && <Menu hasSave={Boolean(savedRun)} onNavigate={navigate} onStart={(resumeRun) => (resumeRun ? resume() : requestNewGame())} />}
    {screen === "name" && <NameScreen settings={settings} setSettings={setSettingsState} onBack={() => navigate("menu")} onStart={beginFromName} />}
    {screen === "intro" && <IntroSequence audio={audio} reducedMotion={settings.reducedMotion} onDone={startFreshAfterIntro} />}
    {screen === "leaders" && <Leaders entries={leaderboard} onBack={() => navigate("menu")} />}
    {screen === "how" && <HowTo onBack={() => navigate("menu")} />}
    {screen === "settings" && <SettingsPage settings={settings} setSettings={setSettingsState} onBack={() => navigate("menu")} />}
    {screen === "credits" && <Credits onBack={() => navigate("menu")} />}
    {screen === "game" && <main className="game-shell"><GameCanvas key={runKey} ref={gameRef} settings={settings} audio={audio} initialSave={initialSave} startInTutorial={startInTutorial} onHud={setHud} onModal={setModal} onSave={(s) => { setSavedRun(s); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); }} onRunEnd={handleRunEnd} onPauseChange={(v) => { setPaused(v); if (!v) setMapOpen(false); }} onDungeonChange={() => {}} /><GameHud hud={hud} onPause={() => togglePause(true)} onFullscreen={fullscreen} />{modal && <ChoiceModal modal={modal} gold={hud.gold} onChoose={(id) => gameRef.current?.choose(id)} onDiscard={() => gameRef.current?.discard()} onClose={() => gameRef.current?.closeNote()} onRefresh={() => gameRef.current?.refreshShop()} onClaimChest={() => gameRef.current?.claimChest()} onQuiz={(i) => gameRef.current?.submitQuiz(i)} />}{mapOpen && <FullscreenMap hud={hud} onClose={closeMap} />}{paused && !modal && !mapOpen && !result && <PauseOverlay onResume={() => togglePause(false)} onRestart={restart} onMenu={returnToMenu} />}{showOutro ? <OutroSequence audio={audio} reduced={settings.reducedMotion} onDone={() => setOutroDone(true)} /> : (result && !showOutro && <ResultOverlay result={result} onRestart={restart} onMenu={returnToMenu} />)}</main>}
  </div>;
}
