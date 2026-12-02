/**
 * Minimal robots.txt (RFC 9309) support: the group for our product token,
 * else the `*` group; `Allow` / `Disallow` with `*` and `$`; the longest
 * matching rule wins, `Allow` wins a tie.
 */

export interface RobotsRule {
  allow: boolean;
  pattern: string;
}

/** Rules that apply to `botName`; empty = everything allowed. */
export function parseRobots(robotsTxt: string, botName: string): RobotsRule[] {
  const bot = botName.toLowerCase();
  const groups: { agents: string[]; rules: RobotsRule[] }[] = [];
  let current: { agents: string[]; rules: RobotsRule[] } | undefined;
  let lastWasAgent = false;

  for (const rawLine of robotsTxt.split(/\r?\n|\r/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    const match = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();

    if (field === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === 'allow' || field === 'disallow') {
      // `Disallow:` with no path allows everything: no rule needed.
      if (value === '') continue;
      current.rules.push({ allow: field === 'allow', pattern: value });
    }
  }

  const ours = groups.filter((g) =>
    g.agents.some((a) => a.split('/')[0].trim() === bot),
  );
  const chosen =
    ours.length > 0 ? ours : groups.filter((g) => g.agents.includes('*'));
  return chosen.flatMap((g) => g.rules);
}

/** `pathAndQuery` starts with `/`, e.g. `/contact?x=1`. */
export function isPathAllowed(
  rules: RobotsRule[],
  pathAndQuery: string,
): boolean {
  let best: RobotsRule | undefined;
  let bestLength = -1;
  for (const rule of rules) {
    if (!patternMatches(rule.pattern, pathAndQuery)) continue;
    const length = rule.pattern.length;
    if (length > bestLength || (length === bestLength && rule.allow)) {
      best = rule;
      bestLength = length;
    }
  }
  return best ? best.allow : true;
}

function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const regex = body
    .split('*')
    .map((part) => safeDecode(part).replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${regex}${anchored ? '$' : ''}`).test(safeDecode(path));
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
