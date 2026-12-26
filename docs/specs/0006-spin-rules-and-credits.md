# 0006. Spin rules and credits

**Status**: In Progress  
**Date**: 2026-12-13

## Summary

You start with 100 virtual credits and spend 5 on each spin. A row pays when its first 3, 4, or 5 symbols match. The paytable opens on the game screen, and the result and updated balance appear together after the reveal.

## Context

The first playable spin draws a 5 × 5 board from eight symbols and settles the session before the reveal. Its demo cost is 1 credit, and its calculator awards zero credits on every board. This release adds the rules and feedback players need to understand each outcome. [Release scope](../scope/scope.md#first-release)

The existing session owns the balance and saves one settled result in the current tab. The board and control designs establish the eight stored symbol IDs and the shared control styles. [Session model](0002-game-session-model.md), [shared controls](0003-visual-direction-and-shared-controls.md), [temple board and symbol art](0005-temple-board-and-symbol-art.md)

## Requirements

You can read the payout rules before your first spin, recognize the outcome on the board, and restart when you run out of credits.

- **AC-1**. After Play, you can open a Paytable panel on the game screen without making a spin. It shows the 5 credit cost, the left edge match rule, the three awards, and how awards add across rows. The native button opens and closes the panel by pointer or keyboard, exposes its expanded state, and leaves the board visible. The intro has no Paytable control.
- **AC-2**. A fresh or reset session shows 100 credits and the defined starting board. Each accepted spin draws each of 25 cells independently, with equal chances for the eight symbols. All symbols use the same matching rule. Each row awards only its longest matching prefix, and awards from different rows add together.
- **AC-3**. Each accepted spin charges 5 credits once and adds the combined award once. The previous balance remains visible while the board reveals. At the end, the UI shows the new balance and either `Won 40 credits` or the corresponding total on wins, and `No win` on losses. Only the cells that contribute to a paid win are highlighted. The result is announced through a polite status region.
- **AC-4**. Spin and Reset are blocked during a reveal. An idle balance below 5 disables Spin and shows that more credits are needed to spin. Reset is available whenever the game session is idle and restores the starting state, clearing the last result and its highlights.
- **AC-5**. Reload or return from the intro restores the latest settled result and balance for the same tab, without replaying the animation. An existing demo result keeps its original charge and award. Its zero award stays a loss even when its board would win under the new rules.
- **AC-6**. A failed calculation changes neither the balance nor the last result. If the renderer skips, fails, or leaves during a reveal, the accepted spin remains settled and the matching reveal token releases the controls. On the game screen the player sees the settled result even if the animation was interrupted.

## Options considered

### Option 1. Match from the left in any row

Each row uses the same fixed starting point. Each winning row has one award, and several rows can contribute to one spin.

### Option 2. Match on the center row

A single row is easy to read. With the same draws it produces fewer wins and gives the rest of the board no part in the payout.

### Option 3. Match anywhere within a row

More groups can win. The rules must explain where groups start and how to count multiple groups within the same row.

## Decision

Use option 1 with eight ordinary symbols, independent uniform draws, and a fixed cost. Keep the existing session service and storage format. Share the same rules in the spin calculator and the paytable, with Angular owning the displayed result and PixiJS drawing the winning cells.

## Rationale

Starting at the left edge gives players one place to look in each row. Highlighting each paid prefix shows how the award was earned. For the agreed board and paytable, about 7.6% of spins have at least one winning row. The average award is about 4.50 credits per 5 credit spin, and about 21% of fresh runs reach zero credits without a win. These are averages across independent spins.

Saving before the reveal keeps reload recovery simple. Holding the on screen balance until the animation finishes ties the balance change to the result the player sees.

## Feature design

### Payout rule

In each row, count consecutive copies of the symbol in the first column. Stop at the first different symbol or the end of the row. Use exactly one entry per row. Add the five row awards to get the spin award. The award is the gross amount added after the fixed charge.

| Matching symbols from the left | Award per row |
| --- | ---: |
| 1 or 2 | 0 credits |
| 3 | 40 credits |
| 4 | 150 credits |
| 5 | 400 credits |

For example, one row of three and one row of four pay 190 credits in total. Starting from 100 credits, the new balance is `100 - 5 + 190 = 285`.

### Data model

| Record | Fields and rules |
| --- | --- |
| Game definition | Starting credits `100`, spin cost `5`, award by matching length, the existing starting board, and the eight existing symbol IDs. |
| Session snapshot | One record per tab at `slot-inki:game-session`. Required `version` of `1`, required nonnegative safe integer `balance`, and nullable `latestResult`. |
| Spin result | Zero or one per snapshot. Required 5 × 5 `board`, positive safe integer `creditsCharged`, and nonnegative safe integer `creditsAwarded`. Accept the historical 1 credit charge on restore. |
| Reveal display state | Memory only. The matching token controls when the result is published. Capture the balance visible before the accepted spin. |
| Winning rows | Derived in memory for paid results. Each entry identifies a row and its paid prefix length. Display the cells only when the derived total matches the stored positive award. |

### Local interfaces and value sources

| Action | Key inputs | Outputs and source |
| --- | --- | --- |
| Generate and evaluate | The eight symbol IDs and one random sample per cell | A board drawn with uniform indexing into the catalog. The evaluator reads the completed board and returns the total and paid prefixes using the award table. |
| Open the game | Existing same tab snapshot when available | Valid saved balance and result, or the definition's starting credits and board. Use the existing storage notice if storage is unavailable. |
| `GameSession.spin()` | Current session and game definition | Existing rejection reason or a settled result and token. `balance = previous balance - creditsCharged + creditsAwarded`. Preserve the snapshot on rejection. |
| Board reveal and finish | Result board, derived paid cells, and the session token | Animate the board with highlights cleared. At completion or interruption, finish with the matching token and show the settled board, result, and balance together. Clear the held display state on leaving. A stale completion cannot publish over a later spin. |
| Open Paytable | Native button and disclosure state | Read cost and award values from the same definition used for settlement. Explain the left edge and sum rule in text. Opening or closing does not change the spin state. |
| `GameSession.reset()` | An open, idle session | Definition's starting board and credits, cleared result, and fresh snapshot. |

The session is local to the current tab and the player controls it through the game screen. The credits are free virtual game state. Retain the existing checked snapshot parser and the in memory fallback when storage is unavailable. Release rules use the existing TypeScript, Angular, and PixiJS setup.

### Critical test scenarios

- Open Paytable by keyboard on the game screen. Check the visible rule and numeric awards against the definition and close the panel. **AC-1**.
- Use fixed boards for a loss, exactly three, exactly four, exactly five, an interior match, an interrupted prefix, and two paid rows. Verify longest prefix scoring, cell positions, and the 285 credit example. Feed fixed random samples to verify cell draws use every symbol index. **AC-2**, **AC-3**.
- Spin a fixed win and a fixed loss through the game controls. Check the previous balance during the reveal, the new balance and announcement afterward, and paid cells on the win alone. **AC-3**.
- Try repeat Spin and Reset during the reveal. At a balance of 5, accept one losing spin. Below 5, reject Spin and allow Reset. Reset an idle session with credits remaining as well. **AC-4**.
- Reload during a paid reveal and verify the completed result appears once. Load a valid old 1 credit result with a zero award and a board that would now win. Verify its balance, charge, zero award, and clear highlights. **AC-5**.
- Force a calculator failure, reject a board reveal, and deliver an old completion after a later spin begins. Check that the first case preserves state, the second shows the committed outcome, and the last leaves the current reveal in control. **AC-6**.

## Build plan

1. Complete the usable spin loop with the shared rules, fixed cost, session settlement, game screen paytable, and win or loss display. Wire it through Play and Spin before adding visual reveal coordination. **AC-1**, **AC-2**, **AC-3**.
2. Coordinate result publication, PixiJS highlights, and control availability with the existing reveal token. Complete idle reset, low credit messaging, and the interrupted reveal paths. **AC-3**, **AC-4**, **AC-6**.
3. Verify current and older saves with the existing snapshot format. Run the fixed board fixtures, keyboard checks, and same tab reload and reset journeys. **AC-1** through **AC-6**.

## Consequences

The release keeps one small saved record and one shared payout definition. Five row wins can add up to 2,000 credits on a single board. Rule changes in a future release will need to account for how already settled wins recover their highlights.
