/**
 * HTML read with regexes and string work only (no DOM, no JavaScript):
 * entities, tag attributes, visible text and links.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  trade: '™',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  bull: '•',
  middot: '·',
  deg: '°',
  times: '×',
  commat: '@',
  period: '.',
  agrave: 'à',
  acirc: 'â',
  ccedil: 'ç',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  euml: 'ë',
  icirc: 'î',
  iuml: 'ï',
  ocirc: 'ô',
  ugrave: 'ù',
  ucirc: 'û',
  Eacute: 'É',
};

export function decodeEntities(value: string): string {
  return value.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,8}));/gi,
    (match, dec?: string, hex?: string, name?: string) => {
      if (dec || hex) {
        const code = dec ? Number(dec) : parseInt(hex!, 16);
        return code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      }
      return (
        NAMED_ENTITIES[name!] ?? NAMED_ENTITIES[name!.toLowerCase()] ?? match
      );
    },
  );
}

/** Attributes of one tag's source (`<meta name="x" content='y'>`). */
function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  for (const m of tag.matchAll(re)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

export function metaTags(html: string): Record<string, string>[] {
  return [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) =>
    parseAttributes(m[0]),
  );
}

const INVISIBLE_BLOCKS =
  /<(script|style|noscript|template|svg|iframe|object|canvas|select)\b[\s\S]*?<\/\1\s*>/gi;
const BLOCK_TAGS =
  /<\/?(?:p|div|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|aside|main|blockquote|address|dd|dt|dl|form|label|figcaption|br|hr)\b[^>]*>/gi;

/** Text lines of the body (tags, scripts and styles removed, whitespace collapsed). */
export function textLines(
  html: string,
  { dropNav }: { dropNav: boolean },
): string[] {
  let s = html.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<head\b[\s\S]*?<\/head\s*>/i, ' ');
  s = s.replace(INVISIBLE_BLOCKS, ' ');
  if (dropNav) s = s.replace(/<nav\b[\s\S]*?<\/nav\s*>/gi, ' ');
  // Source line breaks are just spaces; block tags make the lines.
  s = s
    .replace(/\s+/g, ' ')
    .replace(BLOCK_TAGS, '\n')
    .replace(/<[^>]*>/g, ' ');
  s = decodeEntities(s);
  return s
    .split('\n')
    .map((line) => line.replace(/(?:\s|\u200b|\u200c|\u200d)+/g, ' ').trim())
    .filter(Boolean);
}

function title(html: string): string | undefined {
  const raw = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html)?.[1];
  const value = raw && decodeEntities(raw).replace(/\s+/g, ' ').trim();
  return value || undefined;
}

function metaDescription(html: string): string | undefined {
  const tag = metaTags(html).find(
    (a) =>
      a.name?.toLowerCase() === 'description' ||
      a.property?.toLowerCase() === 'og:description',
  );
  const value = tag?.content?.replace(/\s+/g, ' ').trim();
  return value || undefined;
}

/**
 * Visible text for AI scoring: title, meta description and body text without
 * scripts, styles and `<nav>` menus; whitespace collapsed, repeated lines
 * dropped. Not capped (see `extractSiteSignals`).
 */
export function extractVisibleText(html: string): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const line of [
    title(html),
    metaDescription(html),
    ...textLines(html, { dropNav: true }),
  ]) {
    if (!line || seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
  }
  return lines.join('\n');
}

export interface PageLink {
  url: string;
  text: string;
}

/** `<a href>` links resolved against the page URL (or `<base href>`), http(s) only. */
export function extractLinks(html: string, pageUrl: string): PageLink[] {
  const baseHref = /<base\b[^>]*>/i.exec(html);
  let base = pageUrl;
  if (baseHref) {
    const href = parseAttributes(baseHref[0]).href;
    try {
      if (href) base = new URL(href, pageUrl).toString();
    } catch {
      // keep the page URL
    }
  }

  const links: PageLink[] = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const attrs = parseAttributes(m[1]);
    if (!attrs.href) continue;
    let url: URL;
    try {
      url = new URL(attrs.href.trim(), base);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    url.hash = '';
    const text = [
      decodeEntities(m[2].replace(/<[^>]*>/g, ' ')),
      attrs['aria-label'],
      attrs.title,
    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    links.push({ url: url.toString(), text });
  }
  return links;
}
