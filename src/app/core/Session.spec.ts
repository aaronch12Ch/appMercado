import { TestBed } from '@angular/core/testing';
import { Session } from './Session';

describe('Session', () => {
  const response = { token: 't', expiresInSeconds: 60, renewalsLeft: 2, roles: ['ADMIN' as const] };

  beforeEach(() => sessionStorage.clear());

  it('keeps the session across reloads and counts from the duration', () => {
    TestBed.inject(Session).start(response);
    TestBed.resetTestingModule();
    const restored = TestBed.inject(Session);
    expect(restored.current()?.token).toBe('t');
    expect(restored.secondsLeft()).toBeGreaterThan(55);
    expect(restored.secondsLeft(Date.now() + 120_000)).toBe(0);
  });

  it('forgets expired or damaged data', () => {
    sessionStorage.setItem('session', JSON.stringify({ token: 't', endsAt: Date.now() - 1 }));
    expect(TestBed.inject(Session).signedIn()).toBe(false);
    TestBed.resetTestingModule();
    sessionStorage.setItem('session', '{broken');
    expect(TestBed.inject(Session).signedIn()).toBe(false);
  });

  it('removes everything on clear', () => {
    const session = TestBed.inject(Session);
    session.start(response);
    session.clear();
    expect(session.signedIn()).toBe(false);
    expect(sessionStorage.getItem('session')).toBeNull();
  });
});
