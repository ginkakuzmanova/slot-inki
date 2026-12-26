# 0007. Optional game audio

**Date**: 2026-12-14  
**Status**: In Progress

## Summary

Slot Inki starts silent and offers a Sound button on the intro and game screens. Once enabled, one quiet temple track plays across both screens, with cues for Play, Spin, reel movement, reel stops, and wins. The game remembers the player's choice on this device and waits for a player action on each page load.

## Context

The intro and game board share the finished jungle temple style from specs 0003, 0004, and 0005. Audio can now follow the visual timing and reinforce the transition into the temple, the reel movement, and the final result.

Players need control over when sound starts. Audio may be unavailable because of browser playback restrictions, device settings, or missing media. Credits, controls, and result messages must remain usable in all of those cases.

## Requirements

As a player, I want to choose whether I hear the temple music and game cues, keep my choice when I return, and silence the game from either screen.

- **AC-1**. On a first visit the game remains silent until the player activates the Sound button. A native Sound button with visible focus and an accessible pressed state is available on both screens. Turning sound off immediately stops the music and any active cues.
- **AC-2**. The browser remembers the player's latest choice across reloads. A saved On choice remains silent on load and starts audio on the first Play or Sound activation. A saved Off choice requires the Sound button to enable audio again.
- **AC-3**. One original, quiet temple music loop plays continuously across the intro and game while sound is on. Entering the game preserves the same loop instance and playback position.
- **AC-4**. With sound on, Play and each accepted Spin play one short cue. Each moving reel rolls audibly until its own stop, then plays one mechanical click when it visibly settles. Only a newly published result with a positive award plays a win cue.
- **AC-5**. Missing media, rejected playback, and unavailable preference storage leave the game playable and its visual and accessible feedback intact. Turning sound off during a spin prevents its later cues, even if the player turns it on again before the spin ends.

## Options considered

### Option 1. Gameplay cues only

Short cues follow the scene transition and the spin lifecycle. This keeps audio focused on player actions and simplifies mixing. It leaves music and continuity between scenes for a later release. (basis: specs 0003 and 0006)

### Option 2. One music loop with gameplay cues

A single loop carries the temple atmosphere between scenes, and short cues give the controls and outcome audible feedback. This adds an original music asset and a mix to verify on top of the cue timing. (basis: specs 0003, 0004, 0005, and 0006)

### Option 3. Music and cues with a separate track per screen

A separate track lets each screen set its own mood. The transition then needs two tracks and a deliberate handoff, which adds production work at the Play moment. (basis: specs 0003, 0004, and 0005)

## Decision

Use one original temple loop and five original gameplay sounds under one Sound button shared by both screens. Keep playback in an Angular audio service using built in browser audio elements. Connect the sounds to Play, Spin, reel animation, and result publication. (basis: specs 0003 and 0006)

## Rationale

The same temple setting connects the screens visually. A continuous loop preserves that connection during Play and lets a short cue mark the transition. A single control makes the choice easy to find, and an explicit activation gives the player control over initial playback. The audio elements can layer the roll of each reel and the other cues without a separate sound engine.

## Feature design

**State and storage**

- Store `on` or `off` in `localStorage` under `slot-inki:audio`. Use Off for a missing or invalid value. If storage is unavailable, keep the current choice in memory for the page lifetime.
- On page load use Off or Ready to start, based on the saved choice. Activating Sound in Off or Ready to start starts playback and saves On. Activating Play in Ready to start starts playback as part of the same action and plays the Play cue. Play in Off opens the game silently.
- Use one icon-only button in the top-right corner of both screens. Show a speaker with sound waves for On, a speaker with a play triangle for Ready, and a speaker with a cross for Off. Keep the accessible name `Sound` in all states. Set `aria-pressed="true"` for On and `aria-pressed="false"` for Ready and Off. Describe the starting behavior for Ready to assistive technology. Activating Sound while On saves Off, stops all media, and clears pending cues.
- Keep one music loop instance at the application level. Start it at the beginning when enabled, and keep it running through screen changes and board resets. Give each reel its own rolling and stop playback, with slight pitch differences. Keep the music quiet enough for the mechanical sounds and win cue to come through.

**Local interface and value sourcing**

| Action | Input | Effect and source |
| --- | --- | --- |
| Sound activation | Current sound state | Toggle playback and persist the choice. Derive the visible and pressed states from the application's audio state. |
| Play | Existing intro button activation | Start saved audio if it is ready to start. Play the `play` cue if enabled. Keep the existing screen transition. |
| Spin | Successful result from `GameSession.spin()` | Play `spin` once, and associate subsequent audio with the returned reveal token if audio is on at acceptance. |
| Reel animation starts | Reveal token and animated board | Start a `reel-roll` loop for each moving column. An animation that skips directly to the result stays silent during the reveal. |
| Reel settled | Reveal token and settled-column count from the board animation | Stop rolling and play `reel-stop` for each newly settled column on the frame that draws it settled. If several land on one frame, reduce each click's level to keep the combined sound controlled. |
| Result published | Current reveal token and `creditsAwarded` from the settled spin | Play `win` once for a positive award after the matching result is published. A restored result has no current reveal token. |

The audio service owns playback and the preference. The board reports successful visual stops and the application decides whether to play a sound. Ignore any cue belonging to an interrupted or stale reveal and any token cleared by turning sound off. An animation that skips directly to the result can still play a win cue when the current paid result is published. If any playback request fails, discard that request and let other audio and gameplay proceed. Finish starting or stopping all media according to the latest Sound choice, including when playback was still starting when the player turned it off.

**Assets**

Create six original clips in `public/game/audio/` with the following names. Edit the music and rolling sound so their endpoints form continuous loops. Keep the reel stop clip short enough to follow the current reel cadence.

| File | Direction |
| --- | --- |
| `temple-loop.mp3` | Quiet temple atmosphere, with light percussion and a sparse melody |
| `play.mp3` | Short entrance chime |
| `spin.mp3` | Short mechanical start |
| `reel-roll.mp3` | Mechanical motor hum and ratchet ticks while a reel turns |
| `reel-stop.mp3` | Short mechanical brake clack |
| `win.mp3` | Brief rising chime |

**Access and storage**

The app reads and writes only the player's local sound choice. The bundled audio files are public and have no dependency on a server account. The sound choice is independent of the credit snapshot.

**Critical test scenarios**

- Start with fresh browser storage. Navigate with the keyboard, enable sound, press Play, and mute on the game screen. Check the focus, state icons, immediate silence, and continuity of the loop. **AC-1**, **AC-3**.
- Reload with On saved. Check silence until Play, then repeat with the Sound button as the first action. Save Off, reload, and confirm Play stays silent. **AC-2**.
- Spin a known loss and win. Observe both Play and Spin cues, the rollers going quiet one by one with a clack on each landing, and cue timing at result publication. Retry during a reveal, reload a stored win, and repeat with reduced motion. **AC-4**.
- Mute and enable again during a spin, force missing clips and playback rejection, and block storage. Confirm stale cues stay silent and credits, controls, and results still work. **AC-5**.

## Build plan

1. Produce the loop and the Play cue. Wire the Sound button through both screens, with saved preference, silence on load, and continuous playback through Play. **AC-1**, **AC-2**, **AC-3**, **AC-4**.
2. Produce the Spin, rolling, braking, and win sounds. Connect them to accepted spins, rendered reel movement and stops, and published wins. Handle mute during playback, skipped animation, media failure, unavailable storage, and stale events. **AC-4**, **AC-5**.
3. Check both screens at phone and desktop sizes and exercise the critical scenarios with sound enabled and disabled. **AC-1** through **AC-5**.

## Consequences

The game gains audio feedback and one musical thread across both screens. Six original clips add production work and media bytes. Verification includes listening for seamless loops, a quiet mix, and cue timing on a phone and desktop.

## References

- [0003. Visual direction and shared controls](0003-visual-direction-and-shared-controls.md)
- [0004. Intro background and logo](0004-intro-background-and-logo.md)
- [0005. Temple board and symbol art](0005-temple-board-and-symbol-art.md)
- [0006. Spin rules and credits](0006-spin-rules-and-credits.md)
