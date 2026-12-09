import { MAX_EMAILS } from '../site-analysis.constants.js';
import { decodeEntities } from './html.js';
import { safeDecodeUri } from './safe-decode-uri.js';

const EMAIL_IN_TEXT =
  /[a-z0-9][a-z0-9._%+-]{0,63}@(?:[a-z0-9-]+\.)+[a-z]{2,24}/gi;
const VALID_EMAIL =
  /^[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/;
const FILE_SUFFIX =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|tiff?|css|js|json|woff2?|ttf|eot|otf|mp4|webm|mov|pdf)$/;
const NOISE_DOMAINS = [
  'example.com',
  'example.org',
  'example.net',
  'domain.com',
  'yourdomain.com',
  'yoursite.com',
  'yourwebsite.com',
  'website.com',
  'mysite.com',
  'email.com',
  'company.com',
  'test.com',
  'sentry.io',
  'sentry-next.wixpress.com',
  'wixpress.com',
  'wix.com',
  'godaddy.com',
  'squarespace.com',
];
const PLACEHOLDER_LOCALS = new Set([
  'you',
  'your',
  'yourname',
  'your.name',
  'name',
  'user',
  'username',
  'email',
  'someone',
  'firstname.lastname',
  'first.last',
  'john.doe',
  'jane.doe',
  'johndoe',
  'janedoe',
]);

function isNoiseEmail(email: string): boolean {
  const [local, domain] = email.split('@');
  return (
    email.length > 80 ||
    FILE_SUFFIX.test(email) ||
    /@\d+x\./.test(email) || // logo@2x.png-like
    /^[0-9a-f]{16,}$/.test(local) || // sentry / tracking keys
    PLACEHOLDER_LOCALS.has(local) ||
    domain.startsWith('example.') ||
    NOISE_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))
  );
}

/** Cloudflare "email protection": hex string, first byte is the XOR key. */
export function decodeCloudflareEmail(hex: string): string {
  const key = parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i + 1 < hex.length; i += 2) {
    out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return out;
}

/** Emails from `mailto:` links, Cloudflare-protected links and the page source. */
export function extractEmails(html: string): string[] {
  const candidates: string[] = [];
  for (const m of html.matchAll(/mailto:([^"'?\s<>]+)/gi)) {
    candidates.push(safeDecodeUri(decodeEntities(m[1])));
  }
  for (const m of html.matchAll(/data-cfemail=["']([0-9a-f]{4,})["']/gi)) {
    candidates.push(decodeCloudflareEmail(m[1]));
  }
  for (const m of html.matchAll(
    /\/cdn-cgi\/l\/email-protection#([0-9a-f]{4,})/gi,
  )) {
    candidates.push(decodeCloudflareEmail(m[1]));
  }
  // JSON-escaped sources: `\u0040` is "@", other escapes (`\u003e`) are separators.
  const source = decodeEntities(
    html.replace(/\\u0040/gi, '@').replace(/\\u[0-9a-f]{4}|\\[nrt]/gi, ' '),
  );
  for (const m of source.matchAll(EMAIL_IN_TEXT)) candidates.push(m[0]);

  const emails: string[] = [];
  for (const raw of candidates) {
    const email = raw.trim().toLowerCase().replace(/\.+$/, '');
    if (
      !VALID_EMAIL.test(email) ||
      isNoiseEmail(email) ||
      emails.includes(email)
    )
      continue;
    emails.push(email);
    if (emails.length >= MAX_EMAILS) break;
  }
  return emails;
}
