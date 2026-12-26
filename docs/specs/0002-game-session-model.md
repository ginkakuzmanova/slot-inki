# 0002. Game session model

**Date**: 2026-12-12  
**Status**: Accepted

## Summary

Slot Inki keeps one game session in the browser tab. Each spin settles its board and virtual credits together before the reveal starts. Reload restores the latest saved result, and Reset returns the player to the starting board and credits.

## Context

The free browser demo has one 5 × 5 board. The session model must support a complete start, spin, settle, and reset loop for the first playable game. A reveal can end early when the player leaves the game view, reloads, or encounters a renderer error.

The separate Spin rules and credits feature sets release credit amounts, symbol behavior, and payout rules. The session needs a contract it can verify with fixtures before those rules exist.

## Requirements

- **AC-1**. On entering the game with no valid saved session, the player gets the fixed starting board, starting credits, and no spin result. Returning from the intro reuses the active session.
- **AC-2**. An accepted spin produces one 5 × 5 result, applies the charge and award once, and attempts to save both the new balance and latest result before the reveal starts.
- **AC-3**. Spin and Reset are blocked during a reveal. Finishing, skipping, or interrupting the reveal releases its lock. An old callback cannot release a newer spin's lock.
- **AC-4**. When credits cannot cover the spin cost, the game explains why Spin is disabled and keeps Reset available while idle. If calculation fails, the current result and credits stay intact, and the player can retry.
- **AC-5**. Reset takes effect immediately while idle. It restores starting credits, clears the latest result, and attempts to save the fresh state.
- **AC-6**. Reload in the same tab restores a valid saved board and balance without replaying the reveal. Missing, invalid, or unsupported snapshots start fresh. If storage access fails, play continues for the current page with a notice that reload may lose progress.

## Options considered

| Option | Benefit | Cost |
| --- | --- | --- |
| Save one settled snapshot before the reveal | Reload restores a complete result, and the renderer can be interrupted safely. | The UI coordinates the reveal separately from the commit. |
| Settle when the reveal completes | The commit lines up with the visual finish when the renderer runs normally. | An interrupted reveal needs a policy for the pending spin. |
| Save every spin | A history could be shown or replayed. | Storage grows, and the session requires history retention and validation rules. |

## Decision

Use an Angular session service for state and lifecycle. Keep calculation and snapshot validation in plain TypeScript. Save one versioned snapshot in `sessionStorage` per tab. The Angular game view starts the reveal from the settled result. PixiJS renders the board and reports animation completion to the view.

## Rationale

The demo needs a resumable balance and one visible result. A single record fits those needs and lets the service save both values in one write. Settling before the reveal makes reload recovery independent of renderer timing. A fixed starting board makes the start and reset paths predictable.

## Feature design

### Data model

| Record | Fields and rules |
| --- | --- |
| Game definition | Required `startingCredits`, `spinCost`, `startingBoard`, and `symbolIds`. Cost is a positive safe integer. Starting credits cover at least one spin and fit in a safe integer. The board contains five rows of five IDs from the catalog. Catalog IDs are unique, stable strings. |
| Session snapshot | One record at `slot-inki:game-session`. Required `version` with value `1`, required nonnegative safe integer `balance`, and required nullable `latestResult`. |
| Spin result | Embedded in the snapshot when present. Required `board` of the same shape as the starting board, `creditsCharged` as a positive safe integer, and `creditsAwarded` as a nonnegative safe integer. An award above zero indicates a win. |
| Reveal state | Held in memory. An active reveal carries an opaque token issued by the session service. The view returns that token when it completes or cancels that reveal. |

Display the latest result board when present and the fixed starting board otherwise. The game definition and calculator are inputs to the session. Model tests use fixture values and a deterministic calculator. The First playable spin feature supplies temporary playable rules until the Spin rules and credits feature defines release values.

### State transitions

| From | Event | To and effect |
| --- | --- | --- |
| Unopened | Enter game | Idle with restored or fresh state. Keep that session when switching views within the app. |
| Idle | Spin with enough credits | Calculate once and commit the result, balance, and reveal token together. Attempt to save the snapshot before returning the result to the view. |
| Idle | Spin with low credits or calculation failure | Stay idle. Return the reason and preserve the current balance and result. |
| Revealing | Spin or Reset | Stay revealing and return `busy`. |
| Revealing | Complete, skip, fail, or leave with the active token | Return to idle with the settled state. Keep the saved snapshot. |
| Idle | Reset | Replace the snapshot with the starting balance and a null result, then attempt to save it. |

Perform calculation and the commit synchronously. Guard settlement against reentry. Release the reveal lock on teardown or renderer failure, including when reveal setup throws. Ignore completion calls with stale or unknown tokens.

### Session interface

The game view reads session state and calls these local service operations within the current tab.

| Operation | Input | Output or effect |
| --- | --- | --- |
| `open()` | First entry to the game view | Restores or creates the session. Further calls reuse the active snapshot. |
| `state` | Read by the game view | Read only current board, balance, latest result, phase, credit eligibility, and storage notice state. |
| `spin()` | None | Settled result and reveal token, or `not-open`, `busy`, `insufficient-credits`, or `calculation-failed`. |
| `finishReveal(token)` | Token returned by `spin()` | Releases the matching reveal. Calling it again has no effect. |
| `reset()` | None | Fresh state, or `not-open` or `busy`. |

### Value sourcing

| Value | Source |
| --- | --- |
| Starting balance and board | Game definition. Reset and fresh start use the same definition. |
| Restored board, balance, and outcome | Valid version 1 snapshot and the game definition's starting board when the result is null. |
| Credit eligibility and charge | Compare the current balance with the configured spin cost. Use that cost as `creditsCharged`. |
| New board and award | Game rules calculator, validated against the board shape, catalog IDs, and credit bounds before commit. |
| New balance | Previous balance minus `creditsCharged` plus `creditsAwarded`. Reject results outside the safe integer range. |
| Busy state and reveal completion | Service phase and the view callback carrying the active reveal token. |
| Storage notice | Browser storage access or write failure. Show it for the current page once it occurs. |

### Consistency and access

The session service is the single writer. Balance and result change as one update, and the reveal callback only releases the lock. Save only the snapshot fields. Parse saved data as untrusted input and validate its version, credit values, result fields, board shape, and symbol membership before use. If saving fails, the in memory result remains settled. A reload can restore only the last successful save.

Browser storage is scoped to the tab session. The player operates on local virtual credits, which they can edit through browser tools. The session carries game data only and has no account identity.

### Critical test scenarios

- Enter the game, go back to the intro, and reenter. Verify the starting board on a fresh session and state reuse after a spin (AC-1).
- Settle a win and a loss with fixed fixtures. Verify the new balance and saved snapshot before calling `finishReveal` (AC-2).
- Attempt Spin and Reset during a reveal. Interrupt it, start another spin, and deliver the old callback. Verify the newer lock stays active (AC-3).
- Exercise a low balance, a calculator failure, and a successful retry. Verify rejected spins leave the snapshot intact (AC-4).
- Reset from an idle session after a spin. Verify the snapshot contains starting credits and a null result (AC-5).
- Reload after settlement during the reveal, then exercise missing, invalid, unsupported, and inaccessible storage. Verify restored or fresh state and the storage notice where applicable (AC-6).

## Build plan

1. Build the smallest complete loop with a game definition fixture, plain TypeScript calculator contract, and Angular service actions for enter, spin, finish, and reset (AC-1, AC-2, AC-3, AC-5).
2. Add version 1 save and restore, snapshot validation, credit checks, and recoverable errors (AC-2, AC-4, AC-5, AC-6).
3. Verify the service contract with deterministic fixtures (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6). Exercise the visible controls and interrupted reveal in the First playable spin feature, once the game view is connected.

## Consequences

- The renderer can change without altering settlement.
- The view releases its reveal token on completion, failure, and teardown. It can animate toward a result that is already saved.
- The player can resume within the current tab session. A reset discards the previous result, and storage failure can cost progress on reload.
