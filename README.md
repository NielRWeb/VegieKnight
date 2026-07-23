# Vegie Knight (NutriQuest Major Update)

Garden-born. Battle-ready.

**Vegie Knight** is a polished, fast-paced top-down 2D pixel-art roguelite exploration and action-RPG designed to make healthy habits, nutrition, and steady wellness engaging and fun through high-quality gameplay and deep mechanics.

Inspired by premium browser roguelites, it features a complete room-based dungeon layout generator, unique procedural landmarks, multi-phase bosses, varied enemies with deliberate attack telegraphs, twelve musical channels, responsive touch + keyboard + gamepad controllers, and an educational Nutrition month quiz Altar.

---

## 📖 Story

Long ago, the five magical Healthy Crystals floated high above the Healthy Kingdom, maintaining vitality, balance, and lush green growth across every garden.

One dark morning, the evil Junkfood King launched a devastating invasion. Fry storms and burger-meteors rained from the sky, corrupting the land and wilting the once-happy vegetable citizens. The Junkfood King stole all five crystals and scattered them across his dangerous dungeons.

Without the crystals, the kingdom begins to rot. Only one small guardian remains with enough courage to save the land: **Vegie Knight**.

Traverse five dangerous zones, master multiple vegetable weapons, learn healthy nutrition secrets, claim the crystals, and defeat the Junkfood King to make the kingdom bloom once more!

---

## 🌟 Key Features

* **Procedural Exploration Graph**: Explore an interconnected grid of rooms (randomized entrance, combat gates, optional chest/altar/heal/shop spaces) that requires routing and mapping rather than walking a straight line.
* **Responsive Combat & Weapon Skills**: Slash, lunge, or shoot with fluid player frames (squash-stretch, trailing trails, and recoil). Swap between up to **three carried weapons** on the fly. Unleash **R and F Weapon Skills** (like *Carrot Dash*, *Husk Shield*, *Overhead Slam*, or *Garlic Cloud*) with active HUD cooldowns.
* **Balanced Arsenal**: Re-balanced weapons (such as the nerf-adjusted *Pea Shooter*) to preserve variety and make every build competitive.
* **Reference-Faithful Creatures**: Battle highly detailed custom enemies that stay faithful to the provided sheets (the animated *Candy Slime*, *Greasy Patty*, *Spider Fries*, *Cheese Blob*, and *Soda Bat*) with distinct AI behaviors, telegraph rings, and expressive faces.
* **Memorable Multi-Phase Bosses**: Fight through five unique boss set-pieces (Burger Baron, Cheese Golem, Soda Serpent, Candy Slime King, and Junkfood King) with phase shifts, custom patterns, and slow-motion killing blows.
* **Educational Nutrition Altar**: Interact with the magical altar once per room to answer trivia on healthy foods, sleep, hydration, and balanced groups for gold, XP, and passive cards.
* **Compact Buff Display**: Easily monitor stacked passive cards (e.g. `DMG ×3`, `HST ×2`) via a clean, compact HUD display.
* **Autosave & Fullscreen Map**: Your progress is automatically saved room-to-room. Toggle the fullscreen minimap (**M**) anytime to trace your steps.
* **Adaptive 8-bit Synth Sequence**: Features twelve distinct hand-tuned tracks that crossfade seamlessly during battles, boss phases, dialogue beats, and cinematics.
* **Accessibility & UI**: Clear Minecraft-style pixel typography, adjustable volume levels, screen-shake settings, high contrast, and reduced motion toggles for smooth 60 FPS play on both desktop and mobile layouts.

---

## 🎮 Controls

| Action | Keyboard | Touch Overlay | Gamepad |
| :--- | :--- | :--- | :--- |
| **Move** | `W`, `A`, `S`, `D` or `Arrows` | Left virtual stick | Left analog stick |
| **Aim & Strike** | Mouse aim + Click, or `Space`, or `J` | `HIT` button | `A` button / Right stick |
| **Dash** | `Shift` or `K` | `DASH` button | `B` button |
| **Interact / Read / Pray**| `E` | `READ` button | `X` button |
| **Swap Weapons** | `Q` | `SWAP` button | `Y` button |
| **Use Skill 1** | `R` | Cooldown Chip (HUD) | Left Bumper / `R1` |
| **Use Skill 2** | `F` | Cooldown Chip (HUD) | Right Bumper / `L1` |
| **Toggle Map** | `M` | Map HUD element | Select / Share |
| **Pause Game** | `P` or `Esc` | Pause HUD element | Start / Options |

---

## 🛠️ Technologies Used

* **Frontend**: React + Vite + TypeScript
* **Styling**: Tailwind CSS
* **Canvas Engine**: Offscreen 2D Canvas rendering with sprite batching and cached pattern fills
* **Audio Synthesizer**: Web Audio API oscillator sequencer (custom 2-voice synth)
* **Storage**: Local Storage API for autosave records, leaderboards, and settings

---

## 🚀 How to Run Locally

### Prerequisites

* [Node.js](https://nodejs.org/) (v18 or higher recommended)
* `npm` or `yarn`

### Setup Instructions

1. **Extract/Clone** the repository to your local machine.
2. Open a terminal in the root folder and install dependencies:
   ```bash
   npm install
   ```
3. Run the local development server:
   ```bash
   npm run dev
   ```
4. Open the displayed URL (usually `http://localhost:5173`) in your web browser.

### Build for Production

To compile the entire game into a single highly optimized, self-contained HTML file (perfect for instant loading, speed, and simple deployments):
```bash
npm run build
```
The output file is generated at `dist/index.html`.

---

## 📦 How to Deploy

Because Vegie Knight is fully built into a single static page, deployment is incredibly simple and completely serverless.

### 1. GitHub Pages (Recommended)

1. **Push** the build artifacts or repository to your GitHub page.
2. On your repository page, click **Settings** (gear icon) → **Pages** (under Code and automation).
3. Under **Build and deployment**:
   * Set **Source** to "Deploy from a branch".
   * Select your branch (e.g. `main` or `gh-pages`) and choose the folder `/docs` or `/root` (if deploying compiled assets).
4. Save and wait 1-2 minutes. Your game is now live at `https://<username>.github.io/<repo-name>/`!

### 2. Vercel

1. Install Vercel CLI locally (`npm i -g vercel`) or sign in at [vercel.com](https://vercel.com).
2. Run the deployment command in your terminal:
   ```bash
   vercel
   ```
3. Set the build folder to `dist` and build command to `npm run build`. Vercel will deploy instantly with a live URL.

### 3. Netlify

1. Drag-and-drop the generated `dist/` folder directly onto [app.netlify.com](https://app.netlify.com).
2. Alternatively, link your GitHub repository to Netlify, set the build command to `npm run build`, and pointing the publish directory to `dist/`.

---

## 🏆 Credits

* **Game Design, Code, Art & Sound**: Niel Rose Barsalote
* **Assets & Concept Art**: Provided under License by the Project Owner.

---

## 📄 License

This project is released under the **MIT License**. See the `LICENSE` file for more details.
