# 0004 · Intro background and logo

**Status**: Accepted  
**Date**: 2026-12-13  
**Approved by**: Project owner on 2026-12-13

## Summary

The intro places the Slot Inki logo and Play inside a warm stone doorway framed by jungle foliage. One centered scene serves both portrait and landscape.

## Context

The original playable intro used a temporary temple image and a styled text title. The release intro follows the [Slot Inki visual direction](0003-visual-direction-and-shared-controls.md).

## Requirements

- **AC-1** Provide separate reusable assets for the temple backdrop and the transparent gold logo with a jade accent.
- **AC-2** Keep the full title and Play visible and readable in portrait and landscape. Show the text title if the logo fails to load.
- **AC-3** Open the game board when the player activates Play by touch or keyboard.

## Decision

Use the approved centered composition and keep both assets separate. The Angular heading gives the logo its accessible name and displays the same title as text if the image fails. The shared native Play button opens the existing game view and moves focus to the game heading.

## Options considered

- One centered scene keeps the doorway and color treatment consistent across orientations and uses one background asset.
- Separate portrait and landscape scenes allow more control over the foliage and stone framing in each crop and require two backgrounds to maintain.

## Rationale

The centered doorway leaves room for both the title and Play at the viewports checked. Using a separate logo lets the intro size it independently and keeps the background reusable.

## Consequences

Portrait shows less side foliage than landscape. The portrait crop fades into the dark page background above and below the doorway.

## Verification

- Verified both WebP files in the production build and confirmed the logo has transparency (AC-1).
- Reviewed Chromium screenshots at 390 × 844 and 1440 × 900. With artwork requests blocked at 320 × 667, the text title appeared and Play opened the board (AC-2, AC-3).
- Verified keyboard focus and Enter on desktop and a tap with touch emulation on phone. `npm run check` passed all 20 tests and the production build (AC-3).
