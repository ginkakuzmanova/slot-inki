import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import type { RevealToken } from './game-session';
import { BOARD_SIZE } from './game-session.model';

const STORAGE_KEY = 'slot-inki:audio';
const LEVELS = {
  'temple-loop': 0.4,
  play: 0.75,
  spin: 0.7,
  'reel-roll': 0.24,
  'reel-stop': 0.68,
  win: 0.75,
};
type Clip = keyof typeof LEVELS;
type Clips = Map<Clip, HTMLAudioElement>;
type SoundState = 'Off' | 'Ready' | 'On';

@Injectable({ providedIn: 'root' })
export class GameAudio {
  private readonly document = inject(DOCUMENT);
  private readonly sound = signal<SoundState>(this.initialState());
  private readonly clips: Clips = new Map();
  private readonly reels = Array.from(
    { length: BOARD_SIZE },
    () => new Map<Clip, HTMLAudioElement>(),
  );
  private reveal: { token: RevealToken; settled: number } | null = null;
  readonly state = this.sound.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  toggle(): void {
    if (this.sound() === 'On') {
      this.sound.set('Off');
      this.stop();
    } else {
      this.enable();
    }

    try {
      this.document.defaultView?.localStorage.setItem(
        STORAGE_KEY,
        this.sound() === 'On' ? 'on' : 'off',
      );
    } catch {
      // The preference still applies for this page.
    }
  }

  enterGame(): void {
    if (this.sound() === 'Ready') this.enable();
    this.play('play');
  }

  startSpin(token: RevealToken): void {
    this.reveal = this.sound() === 'On' ? { token, settled: 0 } : null;
    this.play('spin');
  }

  updateReels(token: RevealToken, settledColumns: number): void {
    const reveal = this.reveal;
    if (reveal?.token !== token) return;

    if (settledColumns === 0) {
      this.reels.forEach((reel, index) => {
        this.play('reel-roll', reel, LEVELS['reel-roll'], 0.9 + index * 0.05, index * 0.08);
      });
      return;
    }

    const newStops = settledColumns - reveal.settled;
    if (newStops <= 0) return;

    const level = LEVELS['reel-stop'] / Math.sqrt(newStops);
    for (let index = reveal.settled; index < settledColumns; index++) {
      const reel = this.reels[index];
      reel.get('reel-roll')?.pause();
      this.play('reel-stop', reel, level, 0.88 + index * 0.06);
    }
    reveal.settled = settledColumns;
  }

  finishReels(token: RevealToken): void {
    if (this.reveal?.token === token) this.pauseRollingReels();
  }

  publishResult(token: RevealToken, creditsAwarded: number): void {
    if (this.reveal?.token !== token) return;
    this.reveal = null;
    if (creditsAwarded > 0) this.play('win');
  }

  interruptReveal(): void {
    this.reveal = null;
    this.pauseRollingReels();
    for (const reel of this.reels) reel.get('reel-stop')?.pause();
  }

  private pauseRollingReels(): void {
    for (const reel of this.reels) reel.get('reel-roll')?.pause();
  }

  private initialState(): SoundState {
    try {
      if (this.document.defaultView?.localStorage.getItem(STORAGE_KEY) === 'on') return 'Ready';
    } catch {
      // Storage can be blocked even in a browser.
    }
    return 'Off';
  }

  private enable(): void {
    this.sound.set('On');
    this.play('temple-loop');
  }

  private play(clip: Clip, clips = this.clips, volume = LEVELS[clip], rate = 1, start = 0): void {
    if (this.sound() !== 'On') return;

    try {
      let media = clips.get(clip);
      if (!media) {
        media = this.document.createElement('audio');
        media.src = `game/audio/${clip}.mp3`;
        media.loop = clip === 'temple-loop' || clip === 'reel-roll';
        media.preservesPitch = false;
        clips.set(clip, media);
      }

      media.volume = volume;
      media.playbackRate = rate;
      media.currentTime = start;
      // Calling pause() also cancels a pending native play() request.
      void media.play().catch(() => undefined);
    } catch {
      // Optional media never interrupts the game.
    }
  }

  private stop(): void {
    this.interruptReveal();
    for (const media of this.clips.values()) media.pause();
  }
}
