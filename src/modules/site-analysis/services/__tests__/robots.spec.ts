import { isPathAllowed, parseRobots } from '../robots.js';

const allowed = (robots: string, path: string) =>
  isPathAllowed(parseRobots(robots, 'LeadScoutBot'), path);

describe('robots.txt', () => {
  it('empty or missing rules allow everything', () => {
    expect(allowed('', '/')).toBe(true);
    expect(allowed('User-agent: *\nDisallow:', '/')).toBe(true);
  });

  it('applies the * group', () => {
    const robots =
      'User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php';
    expect(allowed(robots, '/')).toBe(true);
    expect(allowed(robots, '/wp-admin/edit.php')).toBe(false);
    expect(allowed(robots, '/wp-admin/admin-ajax.php')).toBe(true);
  });

  it('our own group replaces the * group (case-insensitive, version ignored)', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /',
      '',
      'User-agent: leadscoutbot/0.1',
      'Disallow: /private',
    ].join('\n');
    expect(allowed(robots, '/')).toBe(true);
    expect(allowed(robots, '/private/x')).toBe(false);
  });

  it('a group naming another bot does not apply to us', () => {
    const robots = 'User-agent: GPTBot\nUser-agent: bot\nDisallow: /';
    expect(allowed(robots, '/')).toBe(true);
  });

  it('several user-agents share one group', () => {
    const robots =
      'User-agent: Googlebot\nUser-agent: LeadScoutBot\nDisallow: /';
    expect(allowed(robots, '/contact')).toBe(false);
  });

  it('supports * and $ patterns; the longest match wins, Allow wins a tie', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /*.pdf$',
      'Disallow: /search?',
      'Disallow: /page',
      'Allow: /page',
    ].join('\n');
    expect(allowed(robots, '/files/menu.pdf')).toBe(false);
    expect(allowed(robots, '/files/menu.pdf?x=1')).toBe(true);
    expect(allowed(robots, '/search?q=roof')).toBe(false);
    expect(allowed(robots, '/page')).toBe(true);
  });

  it('Disallow: / blocks the home page; comments are ignored', () => {
    expect(
      allowed('# hi\nUser-agent: * # all\nDisallow: / # everything', '/'),
    ).toBe(false);
  });
});
