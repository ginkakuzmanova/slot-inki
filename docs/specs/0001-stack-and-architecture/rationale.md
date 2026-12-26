# Stack and architecture rationale

## Context

Slot Inki is an original free jungle temple browser game. Its first playable slice is an intro, a single 5 × 5 board, and one spin that updates the virtual credit balance.

The scope uses the Skateboard approach. The first milestone is the smallest complete intro to spin flow. The runnable foundation follows Beta verification and needs a local development server and a production build.

## Options considered

| Stack | Benefit | Cost |
|---|---|---|
| Angular CLI, TypeScript, and PixiJS (chosen) | Angular gives the shell a component and build structure. PixiJS has facilities for sprites and board animation. (basis: Angular build guide, PixiJS renderer guide) | The canvas adds setup, cleanup, and a second rendering layer to test. |
| Vite, plain TypeScript, and HTML with CSS Grid | A small dependency set is enough for a basic board. Tile markup is quick to inspect and style. (basis: Vite build guide, Slot Inki scope) | The app would define its own view and session wiring. Richer sprite effects would need added animation code. |
| Vite, React, and HTML with CSS Grid | React components give the two views a structure and reuse native controls. (basis: Vite guide, separation of concerns) | It adds a UI framework and still leaves richer sprite effects to be engineered separately. |

## Rationale

Angular and PixiJS were selected in the design review. The board is their point of integration. Keep the renderer on the drawing side of that boundary so the first playable spin can use temporary art and exercise the same session and credit rules as later art. (basis: Slot Inki scope, separation of concerns, PixiJS renderer guide)

The single URL fits the intro and game flow. A direct PixiJS integration places setup and cleanup with the board component and keeps its dependency list small. Saving the settled session in the current tab covers reloads at the scope requested in the design review. (basis: Slot Inki scope, Angular developer guidance, PixiJS renderer guide)

## References

**Project sources**

- [Slot Inki scope](../../scope/scope.md)
- Angular developer guidance in `.agents/skills/angular-developer/`

**Practice**

- Separation of concerns between presentation, rendering, and game rules

**Web references**

- [Angular build guide](https://angular.dev/tools/cli/build)
- [Angular CLI local setup](https://angular.dev/tools/cli/setup-local)
- [Angular CLI MCP setup](https://angular.dev/ai/mcp)
- [PixiJS renderer guide](https://pixijs.com/guides/components/renderers/)
- [Vite guide](https://vite.dev/guide/)
- [Vite build guide](https://vite.dev/guide/build)
