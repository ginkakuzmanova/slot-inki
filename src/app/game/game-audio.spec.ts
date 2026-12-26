import { TestBed } from '@angular/core/testing';
import { GameAudio } from './game-audio';

describe('GameAudio reel playback', () => {
  const preference = 'slot-inki:audio';
  const plays: HTMLMediaElement[] = [];
  let audio: GameAudio;
  const sources = (file: string) => plays.filter((media) => media.src.endsWith(`/${file}.mp3`));

  beforeEach(() => {
    localStorage.removeItem(preference);
    plays.length = 0;
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      plays.push(this);
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    audio = TestBed.inject(GameAudio);
    audio.toggle();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.removeItem(preference);
    vi.restoreAllMocks();
  });

  it('starts five distinct rollers and stops each one once as it lands', () => {
    const token = Symbol();
    const pause = vi.mocked(HTMLMediaElement.prototype.pause);
    audio.startSpin(token);
    audio.updateReels(token, 0);
    const rollers = sources('reel-roll');
    expect(new Set(rollers).size).toBe(5);
    expect(rollers.every((roller) => roller.loop)).toBe(true);

    audio.updateReels(token, 1);
    expect(pause.mock.contexts).toEqual([rollers[0]]);
    expect(sources('reel-stop')).toHaveLength(1);

    // A delayed frame can settle several columns at once.
    audio.updateReels(token, 4);
    audio.updateReels(token, 4);
    audio.updateReels(token, 5);
    expect(pause.mock.contexts).toEqual(rollers);
    const stops = sources('reel-stop');
    expect(new Set(stops).size).toBe(5);

    audio.finishReels(token);
    audio.publishResult(token, 40);
    expect(sources('win')).toHaveLength(1);
    expect(stops.some((media) => pause.mock.contexts.includes(media))).toBe(false);
  });

  it('mutes all moving reels and ignores stale progress after sound is re-enabled', () => {
    const token = Symbol();
    audio.startSpin(token);
    audio.updateReels(token, 0);
    audio.toggle();
    const pause = vi.mocked(HTMLMediaElement.prototype.pause);
    expect(sources('reel-roll').every((roller) => pause.mock.contexts.includes(roller))).toBe(true);

    audio.toggle();
    audio.updateReels(token, 5);
    audio.publishResult(token, 40);
    expect(sources('reel-stop')).toHaveLength(0);
    expect(sources('win')).toHaveLength(0);
  });
});
