# Slot Inki

**A temple-themed browser game built with Angular and PixiJS.**

Step into a jungle sanctuary, spin five animated reels and match ancient treasures. Slot Inki explores how a modern web application can deliver a game-like experience while maintaining predictable state, accessible controls and testable business logic.

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![PixiJS](https://img.shields.io/badge/PixiJS-8-E72264)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)

![Slot Inki desktop gameplay showing five reels, eight treasure symbols and credit controls inside a jungle temple](docs/images/desktop-game.webp)

## Game experience

<table>
  <tr>
    <td width="72%" valign="top">
      <img src="docs/images/temple-entrance.webp" alt="Slot Inki title screen with a golden logo inside an ancient jungle temple gateway" width="100%" />
      <br /><strong>Temple entrance</strong><br />An illustrated landing screen welcomes players into the game.
    </td>
    <td width="28%" valign="top">
      <img src="docs/images/mobile-win.webp" alt="Mobile gameplay showing three matching jaguars highlighted in gold and a 40-credit award" width="100%" />
      <br /><strong>Mobile gameplay</strong><br />Responsive layout and clear win feedback.
    </td>
  </tr>
</table>

All screenshots above come from the running game during browser verification.

- **Animated 5 × 5 reels** with staggered stops, eight illustrated symbols and highlighted winning combinations.
- **Complete play-credit loop** with a 100-credit starting balance, five-credit spins, a paytable and a reset action.
- **Responsive interface** with keyboard-accessible controls, live status announcements and reduced-motion support.
- **Optional game audio** with temple ambience, reel-specific rolling and landing cues, a win cue and persistent sound preferences.

Slot Inki uses virtual credits for demonstration gameplay.

## Engineering highlights

| Area | Implementation |
| --- | --- |
| Application | Angular signals and computed state drive the game interface. |
| Rendering | PixiJS manages the board, textures, reel animation and winning highlights. |
| Game rules | Pure TypeScript functions calculate spin outcomes and evaluate awards with injectable randomness for repeatable tests. |
| Session | Validated browser `sessionStorage` snapshots restore the balance and latest result after a reload. |
| Resilience | Storage and audio failures are handled gracefully, with reveal tokens protecting against stale animation callbacks. |
| Quality | Strict TypeScript, Vitest unit tests, Prettier and reusable browser verification scenarios. |

### From spin to result

The game calculates and commits the outcome before animating the reels. During the reveal, the spin and reset actions are disabled. The displayed result is released when the matching animation completes. This keeps credit accounting consistent when a player navigates away or an animation is interrupted.

Explore the implementation in the following files.

- [Spin rules and awards](src/app/game/spin-rules.ts)
- [Session and reveal lifecycle](src/app/game/game-session.ts)
- [PixiJS board and reel animation](src/app/game/board-view.ts)
- [Audio coordination](src/app/game/game-audio.ts)
- [Design and acceptance specifications](docs/specs/)
- [Browser verification scenarios](check-verifies/)

## Run locally

The project was developed with Node.js 24 and npm 11.

```bash
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200) and select **Play**.

## Quality checks

```bash
npm run check
```

Runs source formatting checks, the Vitest suite and a production build.

| Command | Purpose |
| --- | --- |
| `npm run format:check` | Check source formatting |
| `npm test -- --watch=false` | Run unit tests once |
| `npm run build` | Create the production build in `dist/` |
