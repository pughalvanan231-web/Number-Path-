# Number Path — Logic Grid Puzzle

**Number Path** is a polished, modular 2D HTML5 Canvas mathematical puzzle game built with **HTML5**, **CSS3**, **JavaScript**, and **HTML5 Canvas** with zero external dependencies.

Guide your animated runner from **START** to **EXIT** across five progressively challenging levels while adapting to dynamic arithmetic rules, avoiding hazards, unlocking sequential checkpoints, managing your lives and timer, and conquering the **NUMBER MASTER GATE**.

---

## Features

- **5 Progressively Challenging Campaign Levels** (`5×5` up to `8×8`) connected with sequential level unlocking, star ratings, best moves/scores, and `localStorage` persistence—plus a direct **👑 Final Challenge** launcher on the Main Menu.
- **Dynamic Arithmetic & Sequence Rules**:
  - Even Numbers (`2, 4, 6...`) and Odd Numbers (`1, 3, 5...`)
  - Multiples (`3, 6, 9, 12...`)
  - Target Operations: **Addition (`+`)**, **Subtraction (`−`)**, and **Multiplication (`×`)**
  - **Prime Numbers** (`2, 3, 5, 7, 11, 13...`)
  - **Fibonacci Sequences** (`1, 1, 2, 3, 5, 8, 13...`)
  - **Hidden Number Patterns** (`4, 8, 12, ?, ?`)
- **Special Tiles**: Addition (`＋`), Subtraction (`−`), Multiplication (`×`), Sequential Checkpoints (`⚑1`, `⚑2`, …), and Bonus Score Stars (`★`).
- **Functional Hazard System (`hazards.js`)**:
  - Static **Dangerous Red Tiles** (`☠`)
  - Periodic **Temporary Danger Zones** and **Temporary Blocked Tiles** with turn warning indicators (`⚠` / `⏳`)
  - **Moving Patrol Sentinels** (`pingpong` and `loop` patrol paths with smooth motion interpolation and next-tile warning rings)
  - **One-Way Restricted Movement Zones** (`ONLY ↑`, `ONLY →`)
  - Built-in BFS solver (`verifyLevelSolvable` / `ensureSolvableLevel`) guaranteeing every board always preserves a valid path to **EXIT**.
- **NUMBER MASTER GATE (Final Boss Challenge)**:
  - Guards the final `EXIT` of Level 5 (`Ultimate Arithmetic`) behind 3 mathematical seals: **Stage 1 (Even Number)** → **Stage 2 (Multiplication)** → **Stage 3 (Prime Number)**, complete with parting gate-door animation, particle fireworks, and `"NUMBER MASTER VICTORY!"`.
- **Complete Scoring, Lives & Timer System**:
  - Points awarded for correct tiles (`+100`), safe tiles (`+20`), completing checkpoints (`+50` to `+120`), bonus tiles (`+250` to `+500`), level clears (`+500`), zero-mistake clears (`+300`), remaining lives (`+100 × ♥`), and par efficiency/stars.
  - **3 Starting Lives (`♥♥♥`)**: Incorrect moves deduct points and lives per level rules; hazard hits deduct `1` life and reset you to the last safe tile; reaching `0` lives or `0:00` time displays **GAME OVER** with final score, **Retry** (preserving campaign progress), and **Main Menu**.
  - Unlimited timer (`∞`) on Level 1; balanced countdown timers (`1:30`, `1:50`, `2:00`, `2:30`) on Levels 2–5.
- **Polished Responsive HUD & Optional Web Audio**:
  - **Top HUD**: Level number & navigation, Score, Timer, Lives, Checkpoints, Intro/Main Menu/How to Play/Sound ON–OFF toggle.
  - **Center Arena**: Active Arithmetic Rule banner, interactive HTML5 Canvas board, and animated player runner.
  - **Bottom Dock**: On-screen D-Pad, **Pause** (`P`), **Hint** (`H`), **Undo** (`Z`), and **Restart** (`R`).
  - Procedural Web Audio synthesizer for button clicks, valid/invalid moves, rule shifts, hazard warnings/hits, gate unlocks, victory fanfare, and game-over chimes, with synchronized `Sound: ON / OFF` toggles.
  - Optimized for **Android mobile browsers, tablets, and desktops** with zero horizontal overflow, responsive 1:1 canvas scaling, and full playability without a physical keyboard.

---

## Project Structure

```text
number-path-game/
├── index.html          # App shell, Intro, Main Menu, Top/Center/Bottom HUD, and modals
├── style.css           # Responsive CSS3 arcade theme, animations, tablet & mobile rules
├── game.js             # Main loop, state machine, timer, Pause/Hint & Master Gate orchestration
├── player.js           # Player interpolation, movement trail, bump & safe-position tracking
├── board.js            # HiDPI Canvas grid renderer, special tiles, hazards, and visual effects
├── levels.js           # 5 campaign level definitions, checkpoints, hazards, and Master Gate
├── rules.js            # Math validators, scoring, lives/penalties, hints, and BFS solver
├── hazards.js          # Moving sentinels, danger zones, temp blocks, restricted zones & checks
├── controls.js         # Touch swipe, canvas tap/click, D-Pad buttons, and optional keyboard
├── ui.js               # HUD telemetry, Main Menu cards, progress bar, overlays & localStorage
├── audio.js            # Procedural Web Audio API sound effects and persistent mute toggle
├── assets/
│   ├── favicon.svg     # Browser tab icon
│   └── logo.svg        # Header & menu brand emblem
└── README.md           # Project documentation
```

---

## How to Run the Game

1. **Open Directly in Browser:**
   Double-click `index.html` inside `number-path-game/` to launch directly in Chrome, Edge, Firefox, Safari, or mobile Android browsers (all scripts use classic defer loading under `window.NumberPath` so `file://` works with zero CORS setup).
2. **Or Serve via Local HTTP Server:**
   ```bash
   cd number-path-game
   python -m http.server 8080
   ```
   Open `http://localhost:8080` in your browser (or visit your machine's local IP on your Android phone/tablet on the same network).

---

## Controls

The game is **100% playable without a physical keyboard** on touchscreens, tablets, and desktop browsers:

| Input | Action |
| --- | --- |
| **Tap Adjacent Tile** | Click or tap any adjacent tile on the board to move there |
| **Touch Swipe** | Swipe Up, Down, Left, or Right anywhere on the board |
| **On-Screen D-Pad** | Tap `▲` `◀` `▶` `▼` in the bottom HUD dock |
| `W A S D` / `Arrow Keys` | *(Optional)* Move Up / Left / Down / Right |
| **Pause** (`P`) | Open/close the Pause menu and pause the countdown timer |
| **Hint** (`H`) | Highlight the next verified valid move toward EXIT |
| **Undo** (`Z` / `Backspace`) | Step backward one move |
| **Restart** (`R`) | Restart the current level (without resetting saved progress) |
| **Sound Toggle** (`M`) | Toggle optional sound effects `ON` / `OFF` |
| `Esc` / `Space` / `Enter` | *(Optional)* Dismiss active modals or rule explanations |

---

## Level Explanations

1. **Level 1 — `Tutorial Trail` (`5×5`, Easy, `∞` Unlimited Time)**
   - Introduces core movement, glowing tutorial path guidance, mistake feedback, and count-based checkpoints shifting through **Even Numbers → Odd Numbers → Multiples of 3**.
2. **Level 2 — `Hazard Shift` (`6×6`, Easy–Medium, `1:30` Timer)**
   - Adds **Dangerous Red Tiles** (`☠`), warning/armed **Danger Zones**, **Safe Zones**, **Safe-Path Highlighting**, and **Moving Sentinels** while transitioning through **Even Numbers → Multiples of 3 → Odd Numbers**.
3. **Level 3 — `Operation Vault` (`6×6`, Medium, `1:50` Timer)**
   - Focuses on live **Arithmetic Operations** (`Target = Left op Tile`), featuring all 5 special tiles (**Addition `＋`**, **Subtraction `−`**, **Multiplication `×`**, **Checkpoint `⚑`**, and **Bonus `★ +250`**) alongside patrolling hazards and temporary blocks.
4. **Level 4 — `Sequence Matrix` (`6×6`, Medium–Hard, `2:00` Timer)**
   - Explores **Prime Numbers → Fibonacci Sequences → Hidden Number Pattern (`4, 8, 12, ?, ?`)** with misleading composite numbers, multiple routes, **Sequential Checkpoints (`⚑1 → ⚑2`)**, **One-Way Restricted Movement Zones** (`ONLY ↑`, `ONLY →`), and upfront rule-change explanations.
5. **Level 5 — `Ultimate Arithmetic` + `NUMBER MASTER GATE` (`8×8`, Hard, `2:30` Timer)**
   - The grand finale combining **Even → Odd → Multiples of 3 → Addition → Subtraction → Multiplication → Prime → Fibonacci** across an `8×8` maze with moving hazards, danger zones, restricted zones, `+500` Bonus tile, and sequential checkpoints—culminating in the 3-stage **NUMBER MASTER GATE** at `EXIT`!
