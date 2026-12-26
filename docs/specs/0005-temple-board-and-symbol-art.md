# 0005. Temple board and symbol art

**Status**: Accepted  
**Date**: 2026-12-13

## Summary

Give the playable 5 × 5 cabinet a warm sandstone frame and eight original emblems. Use the existing reel renderer and keep Spin visible below the cabinet on phones and desktops.

## Context

The [approved cabinet composition](0003-visual-direction-and-shared-controls.md) defines the straight on grid, dark inset squares, warm lighting, and control tray. The [visual preview](../../.lavish/slot-inki-visual-direction.html) records that composition. The playable board uses artwork for every symbol, including the five IDs originally displayed as ranks. The [session model](0002-game-session-model.md) uses their existing IDs when validating saved boards.

## Requirements

- **AC-1** Show 25 square, fully visible cells in a straight on carved sandstone frame. Keep Spin in view with the board at 320 × 568, 390 × 844, and 1280 × 720 CSS pixels with no horizontal scrolling. Let the tray wrap when needed.
- **AC-2** Use original centered emblems for every cell. At 320 px wide, distinguish the emblems by silhouette in grayscale. The board description names each emblem by row.
- **AC-3** Show the settled result after Spin. Draw a steady gold outline around the grid when the spin settles and keep the existing completion text. With reduced motion, show the same final board and outline without reel movement. Clear the outline on Reset and at the start of the next successful spin.
- **AC-4** If emblem artwork fails to load, show a distinct pictogram with its emblem name in the board description. Keep the board playable and preserve the existing treatment for a renderer failure.

## Decision

Keep the cabinet frame in the Angular wrapper and draw the grid, symbols, and result outline in the existing PixiJS board. Use shallow carved patterns around the outer sandstone frame and warm trim around the grid. Keep the inset tile faces dark so the art and result outline read clearly. Create eight original transparent WebP files, one per emblem. Use PixiJS text to draw fallback pictograms. Keep all eight stored symbol IDs and their game behavior.

## Options considered

| Approach | Tradeoff |
|---|---|
| CSS stone frame with individual emblem textures in the existing renderer | Each emblem can be replaced or fall back independently. The frame can size with the existing layout. |
| A painted cabinet image with a transparent opening | Gives the artist more control over the stone texture. The art must align with the grid and stay readable across sizes. |
| Draw the frame and symbols entirely with PixiJS shapes and text | Keeps asset loading simple. The emblems would need detailed drawing code to achieve the agreed carved jewel look. |

## Rationale

The existing wrapper already sizes the cabinet and PixiJS already handles reel movement. Independent emblem files let the artist tune silhouettes in context. Keeping the stored IDs means boards saved with the temporary art pick up the new presentation when reopened.

## Feature design

Use the same cell layout for the starting board, moving reels, and settled board. Place the original emblems on transparent square canvases, centered with roughly 10% clear padding on each edge. Reuse each texture across cells. Keep the image paths relative to the app base so the same files work when the app is served under a subpath.

| Stored ID | Display name | Artwork under `public/game/symbols/` | Silhouette and jewel color | Fallback |
|---|---|---|---|---|
| `✦` | Jaguar | `jaguar.webp` | Broad head, rounded ears, ruby | `✦` |
| `☾` | Serpent | `serpent.webp` | Upright S curve, emerald | `☾` |
| `◆` | Macaw | `macaw.webp` | Side profile with a hooked beak and long tail, sapphire | `◆` |
| `A` | Sun Disc | `sun.webp` | Round disc with rays, gold | `☼` |
| `K` | Temple Idol | `idol.webp` | Stepped rectangular figure, turquoise | `▣` |
| `Q` | Lotus | `lotus.webp` | Wide fan of petals, amethyst | `✿` |
| `J` | Drum | `drum.webp` | Hourglass body with cream hide, terracotta | `◉` |
| `10` | Crystal | `crystal.webp` | Tall pointed prism with two short blades, aqua | `▲` |

Use the matching pictogram as the visible fallback for a missing emblem. Prepare textures once when the renderer initializes and handle any missing image independently. Continue using the board's existing loading and error messages for PixiJS. No changes to the saved session format are needed.

### Value sourcing

| Displayed value | Source |
|---|---|
| Cell order and symbol identity | The existing `Board` from the session or the current reel strip during reveal |
| Emblem file and accessible name | The symbol ID mapping above, shared by settled cells, moving reels, and the board description |
| Steady result outline | The session has a `latestResult` and is in the `idle` phase. Reset clears `latestResult`. The `revealing` phase hides the outline. A restored settled result shows the outline. |
| Reduced motion | The existing `prefers-reduced-motion` check in `BoardView.reveal` |
| Spin availability and outcome text | The existing Angular session controls and status text |

The outline marks a completed reveal for the whole grid.

## Build plan

1. Apply the sandstone border and stable square layout to the playable board with the existing glyphs. Verify that Play opens the board and Spin can be reached and activated at the three target sizes. **AC-1**
2. Add the eight original emblems and their display mapping. Connect both reel and settled rendering, then check grayscale readability and a missing image. Reopen a session saved with the old glyphs and confirm it shows the same board positions and balance. **AC-2, AC-4**
3. Add the steady settled outline. Run Play, Spin, a second Spin, Reset, and reload with ordinary and reduced motion. Check that the outline follows session state and Spin settles once. **AC-3**

## Consequences

One cabinet serves both orientations. Eight small textures are loaded when the game board opens. Fallback pictograms let the renderer continue if an individual artwork file is missing.

## Follow-up

The spin rules and credits feature adds the paytable and supplies win information for any cell highlights.
