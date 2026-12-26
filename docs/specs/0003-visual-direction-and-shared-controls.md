# 0003. Visual direction and shared controls

**Date**: 2026-12-13  
**Status**: Accepted

## Summary

Slot Inki uses cool jungle shadows, warm carved stone, jewel colored symbols, and gold primary buttons. The intro frames the title and Play in a stone doorway. The game places a straight on 5 × 5 cabinet above the credits and Spin controls. The approved visual direction covers phone portrait and desktop landscape.

## Context

The Angular shell currently displays the title. The [stack spec](0001-stack-and-architecture/index.md) gives Angular ownership of the interface and PixiJS ownership of the board drawing and animation. The [session spec](0002-game-session-model.md) owns the balance, spin, and reveal state.

The supplied screenshot guides the board composition, cabinet proportions, and lighting. The [review preview](../../.lavish/slot-inki-visual-direction.html) uses original geometric emblems to demonstrate shape and color while the release art is designed.

## Options considered

| Option | Benefit | Cost |
|---|---|---|
| Shared styles on native Angular buttons | Gives Play and Spin identical behavior and lets later actions reuse the secondary treatment. | Browser checks are needed over each screen background. |
| Independent styles for each screen | Lets each screen tune its controls in isolation. | Focus, spacing, and available states need to be maintained twice. |

## Decision

Use the shared styles on native HTML buttons, with a gold primary variant and a slate secondary variant. Play and Spin use the primary variant. Paytable in the review serves as a secondary style sample. Its behavior belongs to the spin rules and credits feature.

## Rationale

Play and Spin are the main actions on their respective screens. Matching their treatment makes the action easy to recognize after the scene changes. Keeping the controls in HTML gives keyboard and touch users the same actions while the cabinet can size independently as part of the board renderer.

## Standard definition

### Screen composition

| Screen | Phone portrait | Desktop landscape |
|---|---|---|
| Intro | Center the complete title and Play inside the warm doorway. Keep them clear of foliage and viewport edges. | Keep the doorway centered and use the extra width for shaded columns and foliage. |
| Play | Keep all 25 cells square and visible. Let the control tray wrap below the board when it needs space. | Center a straight on, square cabinet. Place the balance and Spin in a tray directly below it. Use the extra width for the temple scene. |

Give the cabinet an outer carved stone frame and a warm inset trim. Use narrow warm dividers around dark, inset square tiles. Build depth with a bevel and shadow. Keep the cabinet straight and the decorative columns outside the five columns of tiles. Use distinct silhouettes for the eight emblems defined in [Temple board and symbol art](0005-temple-board-and-symbol-art.md). Carry a steady outline on highlighted cells when motion is reduced.

### Shared palette and typography

| Role | Value |
|---|---|
| Jungle shadow | `#101722` |
| Warm stone | `#955c45` |
| Primary fill | Gradient from `#ffdc91` to `#e6a14c` |
| Primary label | `#26180e` |
| Secondary fill and label | `#273644` and `#ffe9c9` |
| Focus outline | `#91ffed` |
| Jewel accents | Jade `#46c3a0`, violet `#a48af5`, and cooler blue accents for tile faces |

Use Georgia with a serif fallback for the working title. Use system sans for control labels, credits, and messages. Give credit numerals a fixed digit width so updates keep the tray stable.

### Controls and messages

Use one shared CSS rule set for the button base and the two variants. Keep buttons at least 44 px high and use visible text labels. Provide hover and pressed styles. On keyboard focus draw a 3 px mint outline with a 3 px gap and enough room around the button to show the full outline.

```html
<button type="button" class="game-button game-button--primary">Play</button>
```

The play view owns the control state. Read balance and availability from the session when the playable spin feature connects them. Use a native disabled state for unavailable Spin, and put the reason in adjacent text such as “Not enough credits” or “Revealing result.” Keep result feedback readable with motion reduced. Temporary credits, spin cost, and symbols in the visual preview are example values.

### Verification and rollout

Apply the standard to both screens as they are built. At 320 px and 390 px portrait and 1280 px landscape, check that the title, controls, and all 25 cells remain visible without horizontal scrolling. Tab to Play and Spin and check the full outline, then verify Enter and Space activate each enabled button. Check a disabled Spin with visible reason text and a result with reduced motion. Check label contrast on the rendered primary, secondary, and disabled backgrounds.

## Consequences

The first playable spin can use temporary art and the shared styles. Release art and the final logo are owned by the intro and board art features. Changes to credits, wagers, and spin rules follow the session and spin rules specs.
