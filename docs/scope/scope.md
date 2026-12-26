# Slot Inki scope

Slot Inki is an original jungle temple slot game. This plan assumes a free browser demo with virtual credits and one playable 5 × 5 board.

**Build approach** is Skateboard. Make the smallest complete game you can play from intro to spin result.

**Workflow** is Alpha. Check each feature in the app after building it. The game rules and runnable foundation use Beta so they also receive a test pass.

## At a glance

| # | Feature | Phase | Status |
|---|---|---|---|
| 1 | Stack and architecture | Foundation | done |
| 2 | Coding standards and tooling | Foundation | done |
| 3 | Game session model | Foundation | done |
| 4 | Visual direction and shared controls | Foundation | done |
| 5 | First playable spin | Skeleton | done |
| 6 | Intro background and logo | First release | done |
| 7 | Temple board and symbol art | First release | done |
| 8 | Spin rules and credits | First release | in-progress |
| 9 | Optional game audio | First release | in-progress |

## Foundation

### 1. Stack and architecture · done · Beta

Set up the browser game so you can run and build it locally.

**Done when** the stack decision is recorded and the game shell opens locally and builds.

**Spec** [0001](../specs/0001-stack-and-architecture/index.md)

- [x] Decide the stack (spec) `/architect stack and architecture`
- [x] Scaffold and check the Angular shell `/develop scaffold stack and architecture`

### 2. Coding standards and tooling · done

Set conventions and checks for the runnable project.

**Done when** the project records its coding conventions and its chosen checks pass.

**Conventions and checks** [README](../../README.md#coding-standards-and-checks)

- [x] Capture conventions and tooling `/audit`

### 3. Game session model · done

Define the board, symbols, spin result, and virtual credit balance. Start with one local session and a reset to the starting balance.

**Done when** the session model covers starting, spinning, settling one result, and resetting.

**Spec** [0002](../specs/0002-game-session-model.md)

- [x] Design it (spec) `/architect game session model`
- [x] Build it `/develop game session model`
  - [x] Start, settle, finish the reveal, and reset one local session (AC-1, AC-2, AC-3, AC-5).
  - [x] Save and restore settled state and handle low credits, calculation errors, and storage failures (AC-2, AC-4, AC-5, AC-6).
  - [x] Check the session actions with deterministic fixtures (AC-1 through AC-6).
- [x] Verify it `/check verify game session model` ([browser check](../../check-verifies/game-session-model.verify.js))

**Code** [Session service](../../src/app/game/game-session.ts) and [fixture tests](../../src/app/game/game-session.spec.ts)

### 4. Visual direction and shared controls · done

Use the reference for mood and composition. Pair cool jungle shadows with warm carved stone, jewel colors, and original motifs. Set shared typography and control styles for intro and play.

**Done when** the visual guide covers both screens and the base controls have legible labels and visible keyboard focus.

**Spec** [0003](../specs/0003-visual-direction-and-shared-controls.md)

- [x] Design it (spec) `/architect visual direction and shared controls`

## Skeleton

### 5. First playable spin · done · Beta

Connect the game screen to the local session with temporary art.

**Done when** you can press Spin, see a generated board, and see the session balance update once.

- [x] Build it `/develop first playable spin`

**Code** [Game screen](../../src/app/app.ts) and [PixiJS board](../../src/app/game/board-view.ts)

## First release

### 6. Intro background and logo · done · Alpha

Create an original jungle temple background with layered foliage, a stone doorway, and warm light behind the title area. Use Slot Inki as the working title for a separate, transparent logo with carved gold lettering and a stone or jade accent.

**Done when** the background and logo are available as separate reusable assets, the full title and Play button stay readable in portrait and landscape, and Play opens the board by touch or keyboard.

**Spec** [0004](../specs/0004-intro-background-and-logo.md)

- [x] Ratify the art direction `/architect intro background and logo`
- [x] Build it `/develop intro background and logo`
- [x] Verify it (see verification in spec 0004)

**Code** [Intro template](../../src/app/app.html) and [intro styles](../../src/app/app.css)

### 7. Temple board and symbol art · done · Alpha

Frame the 5 × 5 board in carved stone. Fill every cell with an original jewel colored animal or temple emblem.

**Done when** all 25 cells and the Spin control fit on phone and desktop layouts, symbols are recognizable by shape as well as color, and a visible result highlight still works with reduced motion.

**Spec** [0005](../specs/0005-temple-board-and-symbol-art.md)

- [x] Design it (spec) `/architect temple board and symbol art`
- [x] Build it `/develop temple board and symbol art`
  - [x] Carved sandstone cabinet and responsive grid (AC-1)
  - [x] Original animal and temple emblems with missing art fallback (AC-2, AC-4)
  - [x] Settled result outline with reduced motion support (AC-3)
- [x] Verify it `/check verify temple board and symbol art`

**Code** [Cabinet styles](../../src/app/app.css), [PixiJS board](../../src/app/game/board-view.ts), and [symbol art](../../public/game/symbols/)

### 8. Spin rules and credits · in-progress · Beta

Give each spin a fixed credit cost and show a small paytable with one clear win rule. A wild symbol can be included if its substitution rule fits on the same paytable.

**Done when** you can start at the intro, read the rules, spin, distinguish a win from a loss, and see the matching balance change. A second spin waits for settlement, and you can reset when your credits run out.

**Spec** [0006](../specs/0006-spin-rules-and-credits.md)

- [x] Design it (spec) `/architect spin rules and credits`
- [x] Build it `/develop spin rules and credits`
  - [x] Shared payout rules, session settlement, and paytable (AC-1, AC-2, AC-3)
  - [x] Reveal timing, paid cell outlines, reset, and credit controls (AC-3, AC-4, AC-6)
  - [x] Fixed board, keyboard, and saved session checks (AC-1 through AC-6)
- [x] Verify it `/check verify spin rules and credits`
- [x] Test it `/test spin rules and credits`

**Code** [Spin rules](../../src/app/game/spin-rules.ts), [game screen](../../src/app/app.html), and [PixiJS board](../../src/app/game/board-view.ts)

### 9. Optional game audio · in-progress · Alpha

Offer one shared Sound control, a quiet temple loop, and sounds for Play, Spin, each reel's movement and landing, and wins.

**Done when** sound follows the saved choice, the loop continues across screens, and cues follow visible gameplay without interfering with it.

**Spec** [0007](../specs/0007-optional-game-audio.md)

- [x] Design it (spec) `/architect optional game audio`
- [x] Build it `/develop optional game audio`
- [ ] Verify it `/check verify optional game audio`

**Code** [Audio service](../../src/app/game/game-audio.ts), [game screen](../../src/app/app.html), and [clips](../../public/game/audio/)

## Deferred

- [ ] Consider bonus rounds, free spins, and multipliers after the core loop is playable.

## Legend

`planned` means the feature is queued. `in-progress` means design or build is underway. `done` means the feature has passed its agreed checks. The first open box shows where you can start. Alpha adds an app check after build. Beta adds a test pass.
