import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { GAME_DEFINITION, SPIN_CALCULATOR } from './game/game-session';
import { calculateSpin, gameDefinition } from './game/spin-rules';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: GAME_DEFINITION, useValue: gameDefinition },
    {
      provide: SPIN_CALCULATOR,
      useFactory: () => {
        const definition = inject(GAME_DEFINITION);
        return () => calculateSpin(definition);
      },
    },
  ],
};
