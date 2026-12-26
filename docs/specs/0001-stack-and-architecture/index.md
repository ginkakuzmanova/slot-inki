# 0001 Stack and architecture

**Date**: 2026-12-12  
**Status**: Accepted

## Summary

Slot Inki is one Angular browser app with an intro and a game view at the same URL. PixiJS draws and animates the board while Angular displays the controls and credits. The game saves progress for reloads in the current tab. The Beta foundation runs on a local dev server and produces a static build.

## Decision

Use Angular CLI, TypeScript, and PixiJS v8. Mount PixiJS directly in an Angular board component. Keep game rules in a plain TypeScript module and have Angular coordinate the session. (basis: Slot Inki scope, Angular developer guidance, PixiJS renderer guidance)

**Implementation skills**: `angular-new-app` (`angular/angular`, `.agents/skills/angular-new-app/`) · `angular-developer` (`angular/angular`, `.agents/skills/angular-developer/`) · `pixijs` (`pixijs/pixijs-skills`, `.agents/skills/pixijs/`)

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Workspace and tools | One Angular CLI app at the workspace root with strict TypeScript and npm. Use a supported Node version for the chosen stable Angular release and record the versions and lockfile during scaffold. | A single app and lockfile keep local setup reproducible. |
| App shell | Standalone Angular components, HTML and CSS. Switch views in the root shell at one URL. | The intro and game share one entry point and the controls retain native keyboard behavior. |
| Board renderer | PixiJS v8 in the Angular board component for the 5 × 5 board. | PixiJS handles sprites and animation in one canvas. |
| Game logic | Plain TypeScript owns spin calculation and credit rules. An Angular session service owns current state and exposes it to the UI. | The game can calculate and test outcomes independently of the renderer. |
| Session storage | Save one versioned session snapshot in browser `sessionStorage` after a settled change. Restore it on reload in the same tab. | Board progress and virtual credits stay local to the browser session. |
| Delivery | Local Angular dev server and a static Angular production build. | Both satisfy the Beta foundation scope without a hosting dependency. |
| Verification | Keep the CLI generated test setup. Check that the local app opens and the production build succeeds. | The foundation has a runnable check and a test path for the first playable slice. |

### Boundaries

- Angular owns view switching, headings, action buttons, balance, and a text representation of the outcome. PixiJS receives the board and animation cues. Game logic owns the result and credit change.
- The board component owns canvas setup, resize handling, and cleanup. PixiJS initializes asynchronously. Clean up the instance even if the player leaves the view before setup finishes. If initialization fails, display an Angular error state and keep Spin disabled until the board is ready.
- Persist settled game data only. Animation state and PixiJS objects stay in memory. Treat missing, invalid, or unsupported snapshots as a fresh session. If browser storage is blocked, continue in memory for the current page and tell the player that progress may be lost on reload.
- The demo runs in the browser with local virtual credits. Exact snapshot fields, session reset, and credit rules belong to the game session and spin rules specs.

## Consequences

- PixiJS adds a renderer and canvas lifecycle to test. The browser check needs to cover entering and leaving the game view as well as opening the shell.
- Storage belongs to the current tab session. A player who closes it can lose their progress. Credits are editable browser data for a free demo.
- The production output can be served as static files when you choose a host.

## Follow-up

- [ ] Include the optional Angular CLI MCP setup in the Codex project configuration after the workspace exists. Use the project's Angular CLI version to run `ng mcp`. See [Angular CLI MCP setup](https://angular.dev/ai/mcp).
- [ ] Record the Angular scaffold and development skills in the root `AGENTS.md`. Record the PixiJS skill in the board area's `AGENTS.md`.

## Rationale

[Options, tradeoffs, and references](rationale.md)
