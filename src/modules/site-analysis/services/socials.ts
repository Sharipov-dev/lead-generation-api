import { decodeEntities } from './html.js';

type SocialNetwork =
  'facebook' | 'instagram' | 'linkedin' | 'tiktok' | 'youtube' | 'x';
export type Socials = Partial<Record<SocialNetwork, string>>;

interface SocialPattern {
  network: SocialNetwork;
  host: string;
  re: RegExp;
  /** First path segment values that are not a profile. */
  skip?: Set<string>;
}

const URL_TAIL = String.raw`[^\s"'<>\\)\]]+`;

const SOCIAL_PATTERNS: SocialPattern[] = [
  {
    network: 'facebook',
    host: 'facebook.com',
    re: new RegExp(
      String.raw`\/\/(?:www\.|m\.|web\.|[a-z]{2}-[a-z]{2}\.)?(?:facebook|fb)\.com\/(${URL_TAIL})`,
      'gi',
    ),
    skip: new Set([
      'sharer',
      'sharer.php',
      'share',
      'share.php',
      'dialog',
      'plugins',
      'tr',
      'login',
      'login.php',
      'policy',
      'policy.php',
      'policies',
      'privacy',
      'help',
      'legal',
      'business',
      'ads',
      'events',
      'hashtag',
      'watch',
      'photo.php',
      'photo',
      'v2.0',
      '2008',
    ]),
  },
  {
    network: 'instagram',
    host: 'instagram.com',
    re: new RegExp(
      String.raw`\/\/(?:www\.)?instagram\.com\/(${URL_TAIL})`,
      'gi',
    ),
    skip: new Set([
      'p',
      'reel',
      'reels',
      'explore',
      'accounts',
      'stories',
      'tv',
      'about',
      'developer',
      'legal',
      'embed.js',
    ]),
  },
  {
    network: 'linkedin',
    host: 'linkedin.com',
    re: new RegExp(
      String.raw`\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/((?:company|in|school|showcase)\/${URL_TAIL})`,
      'gi',
    ),
  },
  {
    network: 'tiktok',
    host: 'tiktok.com',
    re: /\/\/(?:www\.)?tiktok\.com\/(@[\w.-]+)/gi,
  },
  {
    network: 'youtube',
    host: 'youtube.com',
    re: /\/\/(?:www\.|m\.)?youtube\.com\/((?:channel|c|user)\/[\w.-]+|@[\w.-]+)/gi,
  },
  {
    network: 'x',
    host: 'x.com',
    re: /\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/(?:#!\/)?([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_.])/gi,
    skip: new Set([
      'share',
      'intent',
      'home',
      'i',
      'hashtag',
      'search',
      'widgets',
      'privacy',
      'tos',
      'login',
      'signup',
      'explore',
      'settings',
      'compose',
    ]),
  },
];

function canonicalSocial(
  pattern: SocialPattern,
  tail: string,
): string | undefined {
  const decoded = decodeEntities(tail);
  const [pathPart, query = ''] = decoded.split(/[?#]/, 2);
  const path = pathPart.replace(/\/+$/, '');
  const first = path.split('/')[0].toLowerCase();
  if (!first || pattern.skip?.has(first)) return undefined;
  // facebook.com/profile.php?id=123 — the id is the profile.
  if (pattern.network === 'facebook' && first === 'profile.php') {
    const id = /(?:^|&)id=(\d+)/.exec(query)?.[1];
    return id ? `https://facebook.com/profile.php?id=${id}` : undefined;
  }
  return `https://${pattern.host}/${path}`;
}

/** First profile link per network, as `https://<network host>/<path>`. */
export function extractSocials(html: string): Socials {
  const source = html.replace(/\\\//g, '/');
  const socials: Socials = {};
  for (const pattern of SOCIAL_PATTERNS) {
    for (const m of source.matchAll(pattern.re)) {
      const url = canonicalSocial(pattern, m[1]);
      if (url) {
        socials[pattern.network] = url;
        break;
      }
    }
  }
  return socials;
}

/** The socials stored with an analysis (a JSON column), typed. */
export function storedSocials(site: { socials: unknown }): Socials {
  return (site.socials ?? {}) as Socials;
}
