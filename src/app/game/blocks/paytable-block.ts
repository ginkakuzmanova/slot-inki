import { signal } from '@angular/core';

export class PaytableBlock {
  private readonly expanded = signal(false);
  readonly open = this.expanded.asReadonly();

  toggle(): void {
    this.expanded.update((open) => !open);
  }

  close(): void {
    this.expanded.set(false);
  }
}
