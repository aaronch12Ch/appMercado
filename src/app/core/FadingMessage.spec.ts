import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fadingMessage, messageDuration } from './FadingMessage';

describe('fadingMessage', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('clears the message after a while and restarts the wait when it changes', () => {
    const message = TestBed.runInInjectionContext(() => fadingMessage());
    message.set('Guardado.');
    TestBed.tick();

    vi.advanceTimersByTime(messageDuration - 500);
    message.set('Eliminado.');
    TestBed.tick();
    vi.advanceTimersByTime(messageDuration - 500);
    expect(message()).toBe('Eliminado.');

    vi.advanceTimersByTime(500);
    expect(message()).toBe('');
  });
});
