import { pacificDay, pacificMonth } from '../pacific-time.js';

describe('pacific time', () => {
  it('uses the Pacific date, not UTC', () => {
    // 05:00 UTC on Dec 1 is still the evening of Nov 30 in Los Angeles
    const now = new Date('2026-12-01T05:00:00Z');
    expect(pacificDay(now)).toBe('2026-11-30');
    expect(pacificMonth(now)).toBe('2026-11');
  });

  it('rolls over at Pacific midnight', () => {
    const now = new Date('2026-12-01T08:00:00Z');
    expect(pacificDay(now)).toBe('2026-12-01');
    expect(pacificMonth(now)).toBe('2026-12');
  });
});
