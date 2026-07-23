import { useEffect, useRef, useState } from "react";
import type { PixelAudio } from "./audio";

const W = 480, H = 270;
function px(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); }
function clamp01(t: number) { return Math.max(0, Math.min(1, t)); }
function smooth(t: number) { return t * t * (3 - 2 * t); }

interface Line { t: number; text: string; x?: number; y?: number; size?: number; color?: string; }
interface Scene { duration: number; lines: Line[]; draw: (c: CanvasRenderingContext2D, t: number) => void; }

function crystal(c: CanvasRenderingContext2D, x: number, y: number, s: number, glow: number) {
  c.globalAlpha = 0.3 + glow * 0.4; px(c, x - 6 * s, y - 8 * s, 12 * s, 18 * s, "#bafff0"); c.globalAlpha = 1;
  px(c, x - 3 * s, y - 7 * s, 6 * s, 14 * s, "#6fe4cf"); px(c, x - 1 * s, y - 5 * s, 2 * s, 8 * s, "#efffff");
}
function citizen(c: CanvasRenderingContext2D, x: number, y: number, k: number, t: number, cheer: boolean) {
  const bob = Math.sin(t * (cheer ? 12 : 4) + k) * (cheer ? 3 : 1);
  const cols = ["#e8743a", "#7bc24a", "#d9453f", "#caa14a", "#8e5fb0"];
  px(c, x - 3, y - 6 + bob, 6, 7, cols[k % cols.length]); px(c, x - 2, y - 8 + bob, 4, 2, "#3f8f3f");
  px(c, x - 2, y - 3 + bob, 1, 1, "#16231d"); px(c, x + 1, y - 3 + bob, 1, 1, "#16231d");
  if (cheer) { px(c, x - 5, y - 8 + bob - Math.abs(Math.sin(t * 10 + k)) * 4, 2, 3, cols[k % cols.length]); px(c, x + 3, y - 8 + bob - Math.abs(Math.cos(t * 10 + k)) * 4, 2, 3, cols[k % cols.length]); }
}

const SCENES: Scene[] = [
  { duration: 7, lines: [
    { t: 0.5, text: "The Junkfood King falls.", y: 40, size: 12, color: "#ffd0d0" },
    { t: 2.4, text: "The Five Healthy Crystals rise once more.", y: 232, size: 9, color: "#bafff0" },
  ], draw: (c, t) => {
    px(c, 0, 0, W, H, "#1a0e14");
    // defeated king slumped
    c.globalAlpha = clamp01(1 - t / 4); px(c, W / 2 - 30, 150, 60, 40, "#3a1a22"); px(c, W / 2 - 18, 138, 36, 14, "#5a2230"); c.globalAlpha = 1;
    // crystals ascend
    for (let i = 0; i < 5; i += 1) { const prog = clamp01((t - 1 - i * 0.25) / 2); const cy = 180 - prog * 120; const cx = 90 + i * 75 + Math.sin(t + i) * 4; crystal(c, cx, cy, 1.1, 0.5 + Math.sin(t * 3 + i) * 0.4); }
    // light beam
    c.globalAlpha = clamp01((t - 2) / 2) * 0.4; px(c, W / 2 - 60, 0, 120, H, "#fff4c0"); c.globalAlpha = 1;
  } },
  { duration: 8, lines: [
    { t: 0.4, text: "Dark clouds dissolve into morning.", y: 36, size: 11, color: "#cfe6ff" },
    { t: 3.2, text: "Green returns to every field.", y: 232, size: 9, color: "#bfe88a" },
  ], draw: (c, t) => {
    const clear = clamp01(t / 5);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgb(${120 + clear * 90},${180 + clear * 40},${230})`); g.addColorStop(1, `rgb(${180 + clear * 40},${220},${150 + clear * 40})`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // sun
    c.globalAlpha = clear; px(c, 360, 40, 44, 44, "#fff2a0"); c.globalAlpha = 0.4 * clear; px(c, 352, 32, 60, 60, "#fff2a0"); c.globalAlpha = 1;
    // retreating clouds
    c.globalAlpha = 1 - clear; for (let i = 0; i < 6; i += 1) { const cx = (i * 90 + t * 10) % (W + 120) - 60; px(c, cx, 20 + (i % 3) * 16, 90, 22, "#3a3540"); } c.globalAlpha = 1;
    // hills greening
    const green = Math.floor(120 + clear * 80);
    c.fillStyle = `rgb(60,${green},60)`; c.beginPath(); c.moveTo(0, 190); c.quadraticCurveTo(120, 150, 240, 185); c.quadraticCurveTo(360, 210, W, 175); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = `rgb(40,${green - 20},45)`; c.beginPath(); c.moveTo(0, 220); c.quadraticCurveTo(160, 195, 320, 225); c.quadraticCurveTo(420, 240, W, 215); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    // blooming flowers
    for (let i = 0; i < 20; i += 1) { const fx = (i * 27) % W; const fy = 232 + (i % 3) * 6; const bloom = clamp01((t - 2 - (i % 5) * 0.3) / 1.5); if (bloom > 0) { c.globalAlpha = bloom; px(c, fx, fy, 3, 3, ["#ff8fb0", "#ffd35a", "#b58bff", "#ffffff"][i % 4]); c.globalAlpha = 1; } }
  } },
  { duration: 8, lines: [
    { t: 0.5, text: "The kingdom celebrates.", y: 36, size: 12, color: "#fff2b0" },
    { t: 3.0, text: "Thank you, Hero, for saving the Healthy Kingdom.", y: 232, size: 9, color: "#eaffc5" },
  ], draw: (c, t) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#7fd0ff"); g.addColorStop(1, "#d8f3b0"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    px(c, 360, 40, 44, 44, "#fff2a0");
    c.fillStyle = "#4c9d4d"; c.fillRect(0, 200, W, H); c.fillStyle = "#3a7d3a"; c.fillRect(0, 230, W, H);
    for (let i = 0; i < 10; i += 1) citizen(c, 40 + i * 44, 215 + (i % 2) * 8, i, t, true);
    // confetti + fireworks
    for (let i = 0; i < 40; i += 1) { const fx = (i * 53 + t * 30) % W; const fy = (i * 37 + t * 80) % H; px(c, fx, fy, 2, 2, ["#ff8fb0", "#ffd35a", "#b58bff", "#7ff6d0", "#fff"][i % 5]); }
    for (let b = 0; b < 3; b += 1) { const bt = (t * 0.7 + b * 1.3) % 2; if (bt < 1) { const bx = 100 + b * 140, by = 70 + b * 20; for (let r = 0; r < 10; r += 1) { const a = (r / 10) * Math.PI * 2; const rr = bt * 30; c.globalAlpha = 1 - bt; px(c, bx + Math.cos(a) * rr, by + Math.sin(a) * rr, 2, 2, ["#ffd35a", "#ff8fb0", "#7ff6d0"][r % 3]); } c.globalAlpha = 1; } }
  } },
];

export function OutroSequence({ audio, reduced, onDone }: { audio: PixelAudio; reduced: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [idx, setIdx] = useState(0);
  const nextRef = useRef<() => void>(() => {});
  const sRef = useRef({ sceneStart: 0, lineShown: 0, scene: 0, done: false, endingStart: 0, lastTrack: "" });

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return; const c = canvas.getContext("2d"); if (!c) return; c.imageSmoothingEnabled = false;
    const s = sRef.current; s.sceneStart = performance.now();
    const playTrack = () => { if (s.lastTrack !== "victory") { audio.startTrack("victory"); s.lastTrack = "victory"; } };
    playTrack();
    const advance = () => {
      const sc = SCENES[s.scene]; const t = (performance.now() - s.sceneStart) / 1000;
      const lastLine = sc.lines[sc.lines.length - 1];
      const lineComplete = lastLine && t >= lastLine.t + 1.2;
      if (!lineComplete) { s.lineShown = sc.lines.length; s.sceneStart = performance.now() - (lastLine ? (lastLine.t + 1.3) * 1000 : 0); return; }
      const nx = s.scene + 1;
      if (nx >= SCENES.length) { if (!s.endingStart) { s.endingStart = performance.now(); audio.startTrack("credits"); s.lastTrack = "credits"; } return; }
      s.scene = nx; s.sceneStart = performance.now(); s.lineShown = 0; setIdx(nx);
    };
    nextRef.current = advance;
    const onKey = (e: KeyboardEvent) => { if (e.code === "Escape") { if (!s.done) { s.done = true; onDone(); } } else if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); advance(); } };
    window.addEventListener("keydown", onKey);
    let raf = 0;
    const frame = (now: number) => {
      const t = (now - s.sceneStart) / 1000; const sc = SCENES[s.scene];
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      const camZ = reduced ? 1 : 1.04 - smooth(clamp01(t / sc.duration)) * 0.04;
      c.save(); c.translate(W / 2, H / 2); c.scale(camZ, camZ); c.translate(-W / 2, -H / 2); sc.draw(c, reduced ? 2 : t); c.restore();
      // fade in/out
      const fin = smooth(clamp01(t / 0.7)); const fout = smooth(clamp01((sc.duration - t) / 0.7));
      c.globalAlpha = 1 - Math.min(fin, fout); c.fillStyle = "#000"; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
      // lines
      for (const ln of sc.lines) if (t >= ln.t) { c.globalAlpha = clamp01((t - ln.t) / 0.6); c.fillStyle = ln.color ?? "#fff"; c.font = `700 ${ln.size ?? 10}px "Silkscreen", monospace`; c.textAlign = "center"; c.fillText(ln.text, ln.x ?? W / 2, ln.y ?? H / 2); c.globalAlpha = 1; }
      if (s.endingStart) {
        const e = (now - s.endingStart) / 1000; c.fillStyle = `rgba(4,8,6,${clamp01(e / 1.2)})`; c.fillRect(0, 0, W, H);
        if (e > 1.3) {
          c.globalAlpha = clamp01((e - 1.3) / 1);
          c.fillStyle = "#eaffc5"; c.font = '700 13px "Silkscreen", monospace'; c.textAlign = "center"; c.fillText("Thank you for playing Vegie Knight.", W / 2, 86);
          c.fillStyle = "#9bd35f"; c.font = '400 9px "Silkscreen", monospace';
          const wrap = ["A Nutrition Month game made to promote", "healthy eating, balanced nutrition, and", "happier food choices through play."];
          wrap.forEach((w, i) => c.fillText(w, W / 2, 112 + i * 14));
          c.fillStyle = "#7f988a"; c.font = '400 8px "Silkscreen", monospace'; c.fillText("VEGIE KNIGHT", W / 2, 170); c.fillText("Created by", W / 2, 186);
          c.fillStyle = "#f1ebc9"; c.font = '700 11px "Silkscreen", monospace'; c.fillText("Niel Rose Barsalote", W / 2, 204);
          c.fillStyle = "#7f988a"; c.font = '400 7px "Silkscreen", monospace'; c.fillText("Special thanks to everyone who played.", W / 2, 226);
          c.globalAlpha = 1;
          if (e > 7 && !s.done) { s.done = true; onDone(); }
        }
      } else if (t >= sc.duration + 0.7) advance();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="outro-shell intro-shell">
    <div className="game-canvas-wrap"><canvas ref={canvasRef} width={W} height={H} className="game-canvas intro-canvas" /></div>
    <div className="intro-chrome">
      <div className="intro-progress">{SCENES.map((_, i) => <i key={i} className={i < idx ? "done" : i === idx ? "active" : ""} />)}</div>
      <div className="intro-right"><button className="intro-next" onClick={() => nextRef.current()}>NEXT &#9654;</button><button className="intro-skip" onClick={onDone}>SKIP &#9197;</button></div>
    </div>
    <p className="intro-hint">SPACE advances &middot; ESC skips</p>
  </div>;
}
