// Procedural pixel-art player built to match the supplied sprite sheet:
// a small cyan guardian with a red scarf, a round head that catches the
// light on one side, and a single bright eye. Frames are generated from
// pose parameters so animation can blend, ease, and flip for any facing.

export type PlayerPose =
  | "idle"
  | "walk"
  | "attack"
  | "dash"
  | "hurt"
  | "death"
  | "victory"
  | "interact"
  | "levelup"
  | "crystal";

export const PLAYER_PALETTE = {
  outline: "#0a2632",
  skinHi: "#5fdcf6",
  skin: "#17a8e2",
  skinSh: "#0d6cab",
  eye: "#f2ffff",
  scarf: "#ec3742",
  scarfSh: "#a31d27",
  body: "#1593d6",
  bodySh: "#0b5f9c",
  boot: "#0c4d80",
};

export interface SpriteOptions {
  facingLeft: boolean;
  /** -1 = back/up view, 0 = side, 1 = front/down view. */
  vertical: -1 | 0 | 1;
  pose: PlayerPose;
  /** 0..1 progress through the current pose, eased by the caller. */
  t: number;
  /** Discrete frame index for cyclic animations. */
  frame: number;
  flash?: boolean;
  alpha?: number;
  scale?: number;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Draws the guardian centred horizontally on (cx, cy) with feet near cy+8.
 * The whole figure is authored facing right; facingLeft mirrors it.
 */
export function drawPlayerSprite(ctx: CanvasRenderingContext2D, cx: number, cy: number, opts: SpriteOptions) {
  const { facingLeft, vertical, pose, t, frame } = opts;
  const scale = opts.scale ?? 1;
  const flash = opts.flash ?? false;
  const alpha = opts.alpha ?? 1;
  const P = PLAYER_PALETTE;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale * (facingLeft ? -1 : 1), scale);
  ctx.imageSmoothingEnabled = false;

  // Per-pose motion: anticipation, follow-through, squash and stretch.
  let bob = 0;
  let lean = 0;
  let bodySquash = 0;
  let armFront = 0; // forward extension of the leading arm
  let armBack = 0;
  let armUp = 0; // both arms raised
  let legPhase = 0;
  let headTilt = 0;
  let fade = 1;
  let rise = 0;

  if (pose === "idle") {
    bob = Math.sin(t * Math.PI * 2) * 0.8;
    armFront = Math.sin(t * Math.PI * 2) * 0.4;
  } else if (pose === "walk") {
    legPhase = Math.sin(frame * 1.05) ;
    bob = -Math.abs(Math.sin(frame * 1.05)) * 1.4;
    armFront = Math.sin(frame * 1.05) * 1.6;
    armBack = -Math.sin(frame * 1.05) * 1.4;
  } else if (pose === "attack") {
    // 4-stage swing: wind up, snap out, hold, recover.
    const e = t < 0.25 ? -easeOut(t / 0.25) * 2 : t < 0.6 ? easeOut((t - 0.25) / 0.35) * 5 : 3 - easeInOut((t - 0.6) / 0.4) * 3;
    armFront = e;
    lean = e * 0.4;
    bodySquash = t < 0.25 ? -0.6 : 0.4;
  } else if (pose === "dash") {
    lean = 3;
    bodySquash = 1.1;
    armBack = 2;
    fade = 0.92;
  } else if (pose === "hurt") {
    lean = -2 + t * 2;
    bob = -1 + t;
    headTilt = -1;
  } else if (pose === "death") {
    rise = t < 0.3 ? -easeOut(t / 0.3) * 3 : -3 + easeInOut((t - 0.3) / 0.7) * 9;
    lean = easeInOut(t) * 5;
    fade = 1 - easeInOut(Math.max(0, t - 0.45) / 0.55);
    bodySquash = t > 0.6 ? (t - 0.6) * 3 : 0;
  } else if (pose === "victory") {
    armUp = 3 + Math.sin(t * Math.PI * 4) * 0.8;
    bob = -Math.abs(Math.sin(t * Math.PI * 4)) * 2;
  } else if (pose === "interact") {
    armUp = 2 + Math.sin(t * Math.PI * 3) * 1.4;
    headTilt = Math.sin(t * Math.PI * 3) * 0.6;
  } else if (pose === "levelup") {
    armUp = 3;
    bob = -easeInOut(Math.min(1, t * 1.4)) * 4 + Math.sin(t * Math.PI * 6) * 0.6;
  } else if (pose === "crystal") {
    armUp = 2 + easeOut(Math.min(1, t * 1.6)) * 2;
    bob = -1;
    headTilt = -0.6;
  }

  ctx.translate(lean, bob - rise);
  ctx.globalAlpha = alpha * fade;

  const flashColor = (c: string) => (flash ? "#ffffff" : c);
  const skin = flashColor(P.skin);
  const skinHi = flashColor(P.skinHi);
  const skinSh = flashColor(P.skinSh);
  const scarf = flashColor(P.scarf);
  const scarfSh = flashColor(P.scarfSh);
  const body = flashColor(P.body);
  const bodySh = flashColor(P.bodySh);
  const boot = flashColor(P.boot);
  const outline = flashColor(P.outline);

  // Shadow on the ground (not affected by rise on death).
  ctx.globalAlpha = alpha * fade * 0.35;
  px(ctx, -7, 8 + rise, 14, 3, "#000");
  ctx.globalAlpha = alpha * fade;

  // Legs (two stubby boots that alternate while walking).
  const legSwing = pose === "walk" ? legPhase * 2 : pose === "dash" ? 2 : 0;
  const sq = 1 + bodySquash * 0.12;
  px(ctx, -4 - legSwing, 4, 3, Math.round(4 * sq), outline);
  px(ctx, 1 + legSwing, 4, 3, Math.round(4 * sq), outline);
  px(ctx, -3 - legSwing, 4, 2, Math.round(3 * sq), boot);
  px(ctx, 2 + legSwing, 4, 2, Math.round(3 * sq), boot);

  // Body torso (slightly narrower than the head for a mascot read).
  const torsoH = Math.round(7 / sq);
  px(ctx, -5, -2, 10, torsoH, outline);
  px(ctx, -4, -1, 8, torsoH - 1, body);
  px(ctx, 1, -1, 3, torsoH - 1, bodySh);
  px(ctx, -3, 0, 2, torsoH - 3, skinHi);

  // Back arm (drawn behind the torso).
  const backArmX = -5 + armBack;
  px(ctx, backArmX - 1, -1, 3, 5, outline);
  px(ctx, backArmX, 0, 2, 4, bodySh);

  // Red scarf: a band at the neck with a trailing tail that flaps.
  const tailFlap = Math.sin((frame || t * 6) * 0.9) * 1.5 + (pose === "dash" ? 3 : 0);
  px(ctx, -6, -3, 12, 3, outline);
  px(ctx, -5, -2, 10, 2, scarf);
  px(ctx, 1, -2, 3, 2, scarfSh);
  px(ctx, -7, -2 + (pose === "dash" ? -1 : 0), 2, 4, scarf);
  px(ctx, -8 - tailFlap, 0, 2, 3, scarfSh);

  // Head: round, lit on the facing side, shaded opposite.
  const hx = -6;
  const hy = -13 + headTilt;
  px(ctx, hx, hy, 12, 11, outline);
  px(ctx, hx + 1, hy + 1, 10, 9, skin);
  px(ctx, hx + 6, hy + 1, 4, 9, skinSh);
  px(ctx, hx + 1, hy + 1, 3, 3, skinHi);

  // Eye placement depends on vertical view. Front = two eyes, side = one
  // eye shifted toward the facing direction, back = no eyes.
  if (vertical !== -1) {
    const eyeY = hy + 4;
    if (vertical === 1) {
      px(ctx, hx + 3, eyeY, 2, 2, P.eye);
      px(ctx, hx + 7, eyeY, 2, 2, P.eye);
      if (flash) { px(ctx, hx + 3, eyeY, 2, 2, "#fff"); px(ctx, hx + 7, eyeY, 2, 2, "#fff"); }
    } else {
      px(ctx, hx + 3, eyeY, 3, 3, P.eye);
      px(ctx, hx + 4, eyeY + 1, 1, 1, outline);
    }
  } else {
    // Back of head: a darker seam so the silhouette still reads.
    px(ctx, hx + 5, hy + 2, 2, 7, skinSh);
  }

  // Front arm + hand, raised or thrust depending on pose.
  if (armUp > 0) {
    const ay = -2 - armUp;
    px(ctx, 3, ay - 3, 3, 6, outline);
    px(ctx, 4, ay - 2, 2, 5, body);
    px(ctx, -5, ay - 3, 3, 6, outline);
    px(ctx, -4, ay - 2, 2, 5, body);
    px(ctx, 4, ay - 4, 2, 2, skin);
    px(ctx, -4, ay - 4, 2, 2, skin);
  } else {
    const fx = 4 + armFront;
    const fy = -1 + (pose === "attack" ? -1 : 0);
    px(ctx, fx, fy, 3, 5, outline);
    px(ctx, fx + 1, fy + 1, 2, 4, body);
    px(ctx, fx + 1, fy + 4, 2, 2, skin);
  }

  ctx.restore();
}

/** Large close-up head used in dialogue portraits and the intro narrator. */
export function drawPlayerPortrait(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 3, blink = false) {
  const P = PLAYER_PALETTE;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);
  px(ctx, -7, -8, 14, 13, P.outline);
  px(ctx, -6, -7, 12, 11, P.skin);
  px(ctx, 1, -7, 5, 11, P.skinSh);
  px(ctx, -6, -7, 4, 4, P.skinHi);
  if (!blink) {
    px(ctx, -3, -3, 3, 3, P.eye);
    px(ctx, -2, -2, 1, 1, P.outline);
  } else {
    px(ctx, -3, -1, 3, 1, P.outline);
  }
  px(ctx, -8, 3, 16, 3, P.outline);
  px(ctx, -7, 4, 14, 2, P.scarf);
  px(ctx, 1, 4, 4, 2, P.scarfSh);
  ctx.restore();
}
