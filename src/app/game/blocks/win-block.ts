import type { Application, Container } from 'pixi.js';

const WIN_DURATION_MS = 2200;

export interface WinningFace {
  face: Container;
  x: number;
  y: number;
}

export class WinBlock {
  private cancelAnimation?: () => void;

  get animating(): boolean {
    return this.cancelAnimation !== undefined;
  }

  stop(): void {
    this.cancelAnimation?.();
  }

  show(
    app: Application,
    Graphics: typeof import('pixi.js').Graphics,
    winningFaces: WinningFace[],
  ): void {
    if (winningFaces.length > 0) {
      const outline = app.stage.addChild(new Graphics());
      outline.label = 'winning-outlines';
      for (const { x, y } of winningFaces) {
        outline
          .roundRect(x - 47, y - 47, 94, 94, 6)
          .stroke({ color: '#b86b16', width: 7, alignment: 1 })
          .roundRect(x - 47, y - 47, 94, 94, 6)
          .stroke({ color: '#ffe2a0', width: 3, alignment: 1 });
      }
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.animateWin(app, Graphics, winningFaces);
      }
    }
  }

  private animateWin(
    app: Application,
    Graphics: typeof import('pixi.js').Graphics,
    faces: WinningFace[],
  ): void {
    const effects = faces.map(({ face, x, y }) => {
      const glow = app.stage.addChild(new Graphics());
      glow.position.set(x, y);
      glow
        .roundRect(-45, -45, 90, 90, 7)
        .stroke({ color: '#ffac28', width: 10, alpha: 0.32 })
        .roundRect(-45, -45, 90, 90, 7)
        .stroke({ color: '#fff5ba', width: 4 });

      const splash = app.stage.addChild(new Graphics());
      splash.position.set(x, y);
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        const radius = 43 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        const sparkX = Math.cos(angle) * radius;
        const sparkY = Math.sin(angle) * radius;
        splash
          .star(sparkX, sparkY, 4, i % 3 === 0 ? 7 : 4, 1.8, angle)
          .fill(i % 3 === 0 ? '#fff8d8' : '#ffc04e');
      }
      return { face, scaleX: face.scale.x, scaleY: face.scale.y, glow, splash };
    });

    const start = performance.now();
    let frame = requestAnimationFrame(animate);
    const stop = () => {
      cancelAnimationFrame(frame);
      for (const { face, scaleX, scaleY, glow, splash } of effects) {
        face.scale.set(scaleX, scaleY);
        face.rotation = 0;
        glow.destroy();
        splash.destroy();
      }
      this.cancelAnimation = undefined;
    };
    this.cancelAnimation = stop;

    function animate(now: number): void {
      const progress = Math.min(1, (now - start) / WIN_DURATION_MS);
      const fade = 1 - progress;
      const pulse = Math.sin(progress * Math.PI * 3) ** 2 * fade;
      for (const { face, scaleX, scaleY, glow, splash } of effects) {
        const scale = 1 + 0.12 * pulse;
        face.scale.set(scaleX * scale, scaleY * scale);
        face.rotation = 0.045 * Math.sin(progress * Math.PI * 6) * fade;
        glow.alpha = 0.35 + 0.65 * pulse;
        glow.scale.set(1 + 0.07 * pulse);
        const burst = (progress * 3) % 1;
        splash.scale.set(0.85 + burst * 0.38);
        splash.alpha = (1 - burst) * fade;
      }
      if (progress === 1) stop();
      try {
        app.render();
      } catch {
        if (progress < 1) stop();
        return;
      }
      if (progress < 1) frame = requestAnimationFrame(animate);
    }
  }
}
