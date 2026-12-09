import { normalizeEmail, normalizePhone } from '../contacts.js';

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  John.Doe@Example.COM ')).toBe(
      'john.doe@example.com',
    );
  });
});

describe('normalizePhone', () => {
  it('keeps digits and drops the North American country code', () => {
    expect(normalizePhone('(905) 832-8304')).toBe('9058328304');
    expect(normalizePhone('+1 905-832-8304')).toBe('9058328304');
    expect(normalizePhone('1-905-832-8304')).toBe('9058328304');
    expect(normalizePhone('+14165550123')).toBe(normalizePhone('416 555 0123'));
  });

  it('returns undefined for empty or too short values', () => {
    expect(normalizePhone('')).toBeUndefined();
    expect(normalizePhone(null)).toBeUndefined();
    expect(normalizePhone(undefined)).toBeUndefined();
    expect(normalizePhone('ext. 12')).toBeUndefined();
  });
});
