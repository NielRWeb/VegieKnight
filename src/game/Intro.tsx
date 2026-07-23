import { useEffect, useRef, useState } from "react";
import { INTRO_SCENES } from "./data";
import type { PixelAudio } from "./audio";

const WIDTH = 480;
const HEIGHT = 270;

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function clamp01(t: number) { return Math.max(0, Math.min(1, t)); }
function smooth(t: number) { return t * t * (3 - 2 * t); }

interface CamKey { t: number; x: number; y: number; z: number; }
const CAMS: CamKey[][] = [
  [{ t: 0, x: -34, y: 10, z: 1.16 }, { t: 1, x: 26, y: -8, z: 1.02 }],
  [{ t: 0, x: 0, y: 4, z: 1.0 }, { t: 0.6, x: 0, y: -18, z: 1.22 }, { t: 1, x: 6, y: -26, z: 1.3 }],
  [{ t: 0, x: 44, y: 0, z: 1.22 }, { t: 1, x: -44, y: 12, z: 1.04 }],
  [{ t: 0, x: -64, y: 6, z: 1.04 }, { t: 0.55, x: 10, y: -4, z: 1.18 }, { t: 1, x: 70, y: -14, z: 1.34 }],
  [{ t: 0, x: 0, y: 0, z: 1.08 }, { t: 1, x: 0, y: 0, z: 1.0 }],
];

function camAt(scene: number, nt: number) {
  const keys = CAMS[scene] ?? CAMS[0];
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i += 1) if (nt >= keys[i].t && nt <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  const span = Math.max(0.0001, b.t - a.t);
  const k = smooth(clamp01((nt - a.t) / span));
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
}

function drawVeggieCitizen(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number, panic: number, t: number) {
  const bob = Math.sin(t * 6 + kind) * (panic > 0 ? 2 : 1);
  const colors = ["#e8743a", "#7bc24a", "#d9453f", "#caa14a", "#8e5fb0"];
  px(ctx, x - 3, y - 6 + bob, 6, 7, colors[kind % colors.length]);
  px(ctx, x - 2, y - 8 + bob, 4, 2, "#3f8f3f");
  px(ctx, x - 2, y - 3 + bob, 1, 1, "#16231d"); px(ctx, x + 1, y - 3 + bob, 1, 1, "#16231d");
  if (panic > 0) { px(ctx, x - 4 + Math.sin(t * 20 + kind) * 2, y + 1, 2, 3, colors[kind % colors.length]); px(ctx, x + 2 - Math.sin(t * 20 + kind) * 2, y + 1, 2, 3, colors[kind % colors.length]); }
}

function drawCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, glow: number, t: number) {
  const pulse = 0.5 + Math.sin(t * 4 + x) * 0.3 + glow * 0.6;
  ctx.globalAlpha = 0.25 + glow * 0.4; px(ctx, x - 8, y - 10, 16, 22, "#bafff0"); ctx.globalAlpha = 1;
  px(ctx, x - 4, y - 8, 8, 16, glow > 0.3 ? "#ff8a8a" : "#6fe4cf");
  px(ctx, x - 2, y - 6, 2, 8, "#efffff");
  ctx.globalAlpha = pulse; px(ctx, x - 1, y - 10, 2, 2, "#ffffff"); ctx.globalAlpha = 1;
}

function drawScene0(ctx: CanvasRenderingContext2D, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT); g.addColorStop(0, "#7fd0ff"); g.addColorStop(1, "#d8f3b0");
  ctx.fillStyle = g; ctx.fillRect(-40, -40, WIDTH + 80, HEIGHT + 80);
  px(ctx, 360, 36, 40, 40, "#fff2a0"); ctx.globalAlpha = 0.4; px(ctx, 352, 28, 56, 56, "#fff2a0"); ctx.globalAlpha = 1;
  ctx.fillStyle = "#5fae4b"; ctx.beginPath(); ctx.moveTo(-40, 200); ctx.quadraticCurveTo(120, 150, 240, 190); ctx.quadraticCurveTo(360, 220, 520, 175); ctx.lineTo(520, 320); ctx.lineTo(-40, 320); ctx.fill();
  ctx.fillStyle = "#3f8f3f"; ctx.beginPath(); ctx.moveTo(-40, 230); ctx.quadraticCurveTo(160, 200, 320, 235); ctx.quadraticCurveTo(420, 250, 520, 225); ctx.lineTo(520, 320); ctx.lineTo(-40, 320); ctx.fill();
  for (let i = 0; i < 18; i += 1) { const fx = (i * 31 + 12) % (WIDTH + 40) - 20; const fy = 232 + (i % 3) * 6; px(ctx, fx, fy, 2, 2, ["#ff8fb0", "#ffd35a", "#b58bff"][i % 3]); }
  for (let i = 0; i < 4; i += 1) { const bx = (t * 20 + i * 130) % (WIDTH + 60) - 30; const by = 50 + i * 14 + Math.sin(t * 2 + i) * 4; ctx.strokeStyle = "#2a3a44"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 3, by - 2); ctx.lineTo(bx + 6, by); ctx.stroke(); }
  for (let i = 0; i < 5; i += 1) drawCrystal(ctx, 80 + i * 80, 110 + Math.sin(t + i) * 6, 0, t);
  for (let i = 0; i < 7; i += 1) drawVeggieCitizen(ctx, 60 + i * 56, 215 + (i % 2) * 6, i, 0, t);
}

function drawScene1(ctx: CanvasRenderingContext2D, t: number) {
  drawScene0(ctx, t);
  const cover = clamp01(t / 5);
  ctx.globalAlpha = cover * 0.85; ctx.fillStyle = "#3a3540"; ctx.fillRect(-40, -40, WIDTH + 80, 140 + cover * 40);
  for (let i = 0; i < 7; i += 1) { const cx = (i * 90 + t * 14) % (WIDTH + 120) - 60; ctx.fillStyle = "#2a2630"; ctx.fillRect(cx, 20 + (i % 3) * 18, 90, 24); }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(220,230,255,.4)"; ctx.lineWidth = 1;
  for (let i = 0; i < 10; i += 1) { const wy = 60 + i * 18; const wx = (t * 240 + i * 50) % (WIDTH + 80) - 40; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26, wy); ctx.stroke(); }
  for (let i = 0; i < 5; i += 1) drawCrystal(ctx, 80 + i * 80, 110 + Math.sin(t * 6 + i) * 10, 0.6 + Math.sin(t * 10 + i) * 0.4, t);
  for (let i = 0; i < 7; i += 1) { const dir = i % 2 ? 1 : -1; drawVeggieCitizen(ctx, 60 + i * 56 + dir * t * 9, 215 + (i % 2) * 6, i, 1, t); }
}

function drawScene2(ctx: CanvasRenderingContext2D, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT); g.addColorStop(0, "#2b2433"); g.addColorStop(1, "#5a4a36");
  ctx.fillStyle = g; ctx.fillRect(-40, -40, WIDTH + 80, HEIGHT + 80);
  ctx.fillStyle = "#120c18"; ctx.beginPath(); ctx.moveTo(110, -40); ctx.lineTo(370, -40); ctx.lineTo(300, 70); ctx.lineTo(180, 70); ctx.fill();
  ctx.fillStyle = "#6e3a4a"; ctx.globalAlpha = 0.6; ctx.fillRect(160, 60, 160, 4); ctx.globalAlpha = 1;
  ctx.fillStyle = "#6b5a3a"; ctx.fillRect(-40, 190, WIDTH + 80, 120); ctx.fillStyle = "#4f4229"; ctx.fillRect(-40, 220, WIDTH + 80, 90);
  ctx.fillStyle = "#ffd44b";
  for (let i = 0; i < 50; i += 1) { const fx = (i * 53 + t * 60) % (WIDTH + 40) - 20; const fy = (i * 29 + t * 240) % (HEIGHT + 60) - 30; ctx.save(); ctx.translate(fx, fy); ctx.rotate(0.6); ctx.fillRect(0, 0, 2, 8); ctx.restore(); }
  for (let i = 0; i < 3; i += 1) { const mt = (t * 0.6 + i * 1.3) % 2; const mx = 80 + i * 150; const my = -20 + mt * 240; if (my < 220) { ctx.fillStyle = "#7a4a24"; ctx.beginPath(); ctx.arc(mx, my, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#e0a040"; ctx.fillRect(mx - 7, my - 1, 14, 2); ctx.globalAlpha = 0.5; ctx.fillStyle = "#ffb347"; ctx.fillRect(mx - 2, my - 14, 4, 12); ctx.globalAlpha = 1; } else { ctx.globalAlpha = 0.7; ctx.fillStyle = "#ff7a3a"; ctx.beginPath(); ctx.arc(mx, 220, 14 + Math.sin(t * 20) * 3, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; } }
  ctx.strokeStyle = "rgba(120,180,255,.5)"; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) { const sx = (i * 47) % (WIDTH + 40) - 20; const sy = (t * 320 + i * 30) % (HEIGHT + 40) - 20; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 4, sy + 10); ctx.stroke(); }
}

function drawScene3(ctx: CanvasRenderingContext2D, t: number) {
  drawScene2(ctx, t);
  for (let i = 0; i < 7; i += 1) { const bx = 50 + i * 56; const by = 200 + (i % 2) * 10; const flash = Math.sin(t * 12 + i * 3) > 0.5; px(ctx, bx, by, 6, 8, "#17a8e2"); px(ctx, bx + 1, by - 3, 4, 3, "#ec3742"); if (flash) { ctx.globalAlpha = 0.85; px(ctx, bx + 8, by, 4, 4, "#fff2a0"); ctx.globalAlpha = 1; } }
  for (let i = 0; i < 6; i += 1) { const mx = 80 + i * 56; px(ctx, mx, 198, 8, 9, "#7a4a24"); px(ctx, mx + 1, 195, 6, 3, "#d44235"); }
  const kingY = lerp(-40, 70, clamp01(t / 3)); const kingX = 240 + Math.sin(t * 1.2) * 6;
  px(ctx, kingX - 18, kingY - 16, 36, 30, "#2a0c14"); px(ctx, kingX - 14, kingY - 22, 28, 8, "#7a1226");
  px(ctx, kingX - 8, kingY - 8, 4, 4, "#ff4848"); px(ctx, kingX + 4, kingY - 8, 4, 4, "#ff4848");
  for (let i = 0; i < 5; i += 1) { const ct = clamp01((t - 3 - i * 0.2) / 1.5); const cx = lerp(80 + i * 80, kingX, ct); const cy = lerp(110, kingY, ct); if (ct < 1) drawCrystal(ctx, cx, cy, 0.8, t); }
  ctx.globalAlpha = clamp01((t - 4) / 3) * 0.6; ctx.fillStyle = "#3a3a3a"; ctx.fillRect(-40, 150, WIDTH + 80, 160); ctx.globalAlpha = 1;
  if (t > 6) { ctx.fillStyle = "#ff8a8a"; ctx.font = "700 12px monospace"; ctx.textAlign = "center"; ctx.fillText("HA HA HA!", kingX, kingY - 30 - Math.sin(t * 8) * 2); }
}

function drawScene4(ctx: CanvasRenderingContext2D, t: number) {
  // Fade from black into a hint of the green training grounds.
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT); g.addColorStop(0, "#0a1410"); g.addColorStop(1, lerp(0, 1, clamp01(t / 6)) > 0.5 ? "#173f2c" : "#0a1410");
  ctx.fillStyle = "#05080a"; ctx.fillRect(-40, -40, WIDTH + 80, HEIGHT + 80);
  ctx.globalAlpha = clamp01((t - 2) / 4); ctx.fillStyle = g; ctx.fillRect(-40, -40, WIDTH + 80, HEIGHT + 80);
  ctx.fillStyle = "#1f5236"; ctx.fillRect(-40, 200, WIDTH + 80, 110); ctx.globalAlpha = 1;
  ctx.globalAlpha = 0.18 + Math.sin(t * 2) * 0.06; px(ctx, WIDTH / 2 - 30, 40, 60, 60, "#6fe4cf"); ctx.globalAlpha = 1;
}

const SCENE_DRAW = [drawScene0, drawScene1, drawScene2, drawScene3, drawScene4];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(" "); const lines: string[] = []; let line = "";
  for (const word of words) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test; }
  if (line) lines.push(line); return lines;
}

interface Mote { x: number; y: number; vx: number; vy: number; life: number; kind: number; }

function drawIris(ctx: CanvasRenderingContext2D, open: number) {
  // open 1 = fully visible, 0 = black. Uses an even-odd hole to mask the frame.
  const r = open * Math.hypot(WIDTH, HEIGHT) * 0.62;
  ctx.save(); ctx.fillStyle = "#000"; ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  ctx.moveTo(WIDTH / 2 + r, HEIGHT / 2); ctx.arc(WIDTH / 2, HEIGHT / 2, Math.max(0, r), 0, Math.PI * 2, true);
  ctx.fill("evenodd"); ctx.restore();
}

export function IntroSequence({ audio, reducedMotion, onDone }: { audio: PixelAudio; reducedMotion: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [fast, setFast] = useState(false);
  const nextRef = useRef<() => void>(() => {});
  const stateRef = useRef({ sceneStart: 0, lineStart: 0, scene: 0, lineIndex: 0, done: false, lastTrack: "", sfxWind: false, sfxBoom: false, hold: false, endingStart: 0, motes: [] as Mote[] });

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const s = stateRef.current; s.sceneStart = performance.now(); s.lineStart = performance.now();
    // Each cinematic beat gets its own musical colour, cross-fading via the sequencer.
    const SCENE_TRACKS = ["intro", "d1", "d4", "boss", "credits"] as const;
    const playTrack = (i: number) => { const tr = SCENE_TRACKS[i] ?? "intro"; if (tr !== s.lastTrack) { audio.startTrack(tr); s.lastTrack = tr; } };
    playTrack(0);

    const goNext = () => {
      const next = s.scene + 1;
      if (next >= INTRO_SCENES.length) { if (!s.done && !s.endingStart) s.endingStart = performance.now(); return; }
      s.scene = next; s.sceneStart = performance.now(); s.lineIndex = 0; s.lineStart = performance.now();
      setSceneIndex(next);
      playTrack(next);
      if (next === 1 && !s.sfxWind) { audio.sfx("wind"); s.sfxWind = true; }
      if ((next === 2 || next === 3) && !s.sfxBoom) { audio.sfx("boom"); s.sfxBoom = true; }
    };
    const skip = () => { if (!s.done) { s.done = true; onDone(); } };
    const pressNext = () => { const line = INTRO_SCENES[s.scene].lines[s.lineIndex] ?? ""; const elapsed = (performance.now() - s.lineStart) / 1000; if (elapsed * 34 < line.length) s.lineStart = performance.now() - 1_000_000; else goNext(); };
    nextRef.current = pressNext;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") skip();
      else if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); pressNext(); }
    };
    const onKeyUp = (_e: KeyboardEvent) => { /* hold-to-ff now pointer-only */ };
    const onDown = () => { s.hold = true; setFast(true); };
    const onUp = () => { s.hold = false; setFast(false); };
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onDown); window.addEventListener("pointerup", onUp);

    let raf = 0;
    const frame = (now: number) => {
      const speed = s.hold ? 3 : 1;
      const tRaw = (now - s.sceneStart) / 1000;
      const t = reducedMotion ? 0.5 : tRaw;
      const scene = INTRO_SCENES[s.scene];
      const nt = clamp01(t / scene.duration);
      const cam = reducedMotion ? { x: 0, y: 0, z: 1 } : camAt(s.scene, nt);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.save();
      ctx.translate(WIDTH / 2, HEIGHT / 2); ctx.scale(cam.z, cam.z); ctx.translate(-WIDTH / 2 - cam.x, -HEIGHT / 2 - cam.y);
      SCENE_DRAW[s.scene](ctx, t);
      ctx.restore();

      // Screen-space parallax motes (embers / leaves / sparks) for depth.
      if (!reducedMotion) {
        if (s.motes.length < 26 && Math.random() < 0.4) {
          const kind = s.scene <= 1 ? 0 : s.scene === 4 ? 2 : 1;
          s.motes.push({ x: Math.random() * WIDTH, y: kind === 1 ? HEIGHT + 4 : -4, vx: (Math.random() - 0.5) * 14 + (kind === 0 ? 8 : 0), vy: kind === 1 ? -18 - Math.random() * 14 : 12 + Math.random() * 10, life: 3, kind });
        }
        for (const m of s.motes) { m.x += m.vx * 0.016 * speed; m.y += m.vy * 0.016 * speed; m.life -= 0.016 * speed; const c = m.kind === 0 ? "#cfe6b0" : m.kind === 1 ? "#ff9a3a" : "#7fe0c0"; ctx.globalAlpha = clamp01(m.life); px(ctx, m.x, m.y, 2, 2, c); }
        ctx.globalAlpha = 1; s.motes = s.motes.filter((m) => m.life > 0 && m.y > -10 && m.y < HEIGHT + 10);
      }

      // Cinematic letterbox bars.
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WIDTH, 12); ctx.fillRect(0, HEIGHT - 12, WIDTH, 12);
      // Vignette.
      const vg = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 120, WIDTH / 2, HEIGHT / 2, 300);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Iris wipe in / out at scene edges.
      const irisIn = smooth(clamp01(tRaw / 0.7));
      const irisOut = smooth(clamp01((scene.duration - tRaw) / 0.7));
      drawIris(ctx, Math.min(irisIn, irisOut));

      // Dialogue box with narrator nameplate + typewriter.
      const line = scene.lines[s.lineIndex] ?? "";
      const rate = (s.hold ? 140 : 34) * (reducedMotion ? 4 : 1);
      const lineElapsed = (now - s.lineStart) / 1000 * (s.hold ? 2.4 : 1);
      const shown = line.slice(0, Math.floor(lineElapsed * rate));
      const boxY = HEIGHT - 70;
      ctx.fillStyle = "rgba(4,10,8,.82)"; ctx.fillRect(22, boxY, WIDTH - 44, 52);
      ctx.strokeStyle = "#6fae54"; ctx.lineWidth = 1; ctx.strokeRect(22.5, boxY + 0.5, WIDTH - 45, 51);
      ctx.fillStyle = "#0c2014"; ctx.fillRect(28, boxY - 9, 92, 14); ctx.strokeStyle = "#9bd35f"; ctx.strokeRect(28.5, boxY - 8.5, 91, 13);
      ctx.fillStyle = "#bfe88a"; ctx.font = "800 8px monospace"; ctx.textAlign = "left"; ctx.fillText("NARRATOR", 34, boxY - 1);
      // small crystal glyph on the plate
      ctx.fillStyle = "#7ff6d0"; ctx.fillRect(108, boxY - 6, 4, 7); ctx.fillStyle = "#efffff"; ctx.fillRect(109, boxY - 5, 1, 3);
      ctx.fillStyle = "#f1efd3"; ctx.font = "600 9px monospace";
      const lines = wrapText(ctx, shown, WIDTH - 88);
      lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 32, boxY + 16 + i * 13));
      const complete = lineElapsed * rate >= line.length;
      if (!complete && Math.floor(now / 360) % 2 === 0) { const w = ctx.measureText(shown.split("\n").pop() ?? "").width; ctx.fillText("_", 32 + Math.min(w, WIDTH - 88) + 2, boxY + 16); }
      if (s.hold) { ctx.fillStyle = "#9bd35f"; ctx.font = "700 7px monospace"; ctx.textAlign = "right"; ctx.fillText("FAST >>", WIDTH - 30, boxY - 1); ctx.textAlign = "left"; }

      // Line / scene progression.
      if (complete && lineElapsed * rate >= line.length + (s.hold ? 6 : 18)) {
        if (s.lineIndex < scene.lines.length - 1) { s.lineIndex += 1; s.lineStart = now; }
        else if (tRaw >= scene.duration) goNext();
      }
      if (tRaw >= scene.duration + 0.6 && s.lineIndex >= scene.lines.length - 1) goNext();

      // Gentle fade into the training grounds at the very end.
      if (s.endingStart) {
        const e = (now - s.endingStart) / 1000;
        ctx.fillStyle = `rgba(10,30,20,${clamp01(e / 1.1)})`; ctx.fillRect(0, 0, WIDTH, HEIGHT);
        if (e > 1.2 && !s.done) { s.done = true; onDone(); }
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); canvas.removeEventListener("pointerdown", onDown); window.removeEventListener("pointerup", onUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="intro-shell">
      <div className="game-canvas-wrap"><canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="game-canvas intro-canvas" /></div>
      <div className="intro-chrome">
        <div className="intro-progress">{INTRO_SCENES.map((_, i) => <i key={i} className={i < sceneIndex ? "done" : i === sceneIndex ? "active" : ""} />)}</div>
        <div className="intro-right"><span className={`intro-ff ${fast ? "on" : ""}`}>HOLD CLICK TO FAST-FORWARD</span><button className="intro-next" onClick={() => nextRef.current()}>NEXT &#9654;</button><button className="intro-skip" onClick={onDone}>SKIP &#9197;</button></div>
      </div>
      <p className="intro-hint">SPACE advances &middot; ESC skips &middot; HOLD SPACE / CLICK to fast-forward</p>
    </div>
  );
}
