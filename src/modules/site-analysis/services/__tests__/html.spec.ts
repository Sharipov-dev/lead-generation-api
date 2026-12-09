import { decodeEntities, extractLinks, extractVisibleText } from '../html.js';

describe('decodeEntities', () => {
  it('decodes named, decimal and hex entities; leaves unknown ones', () => {
    expect(decodeEntities('A &amp; B &#8211; C &#x40; &copy; &bogus;')).toBe(
      'A & B – C @ © &bogus;',
    );
  });
});

describe('extractVisibleText', () => {
  it('keeps title, description and body; drops scripts, styles, nav, comments; dedupes lines', () => {
    const text = extractVisibleText(`<html><head><title>Acme &amp; Sons</title>
      <meta name="description" content="Roofing in Ottawa"><style>p{}</style></head>
      <body><nav><a href="/">Home</a><a href="/about">About</a></nav>
      <!-- hidden --><h1>Roofs   that
      last</h1><script>var x = 1;</script><p>Call&nbsp;us</p><p>Call us</p>
      <noscript>Enable JS</noscript></body></html>`);
    expect(text).toBe(
      'Acme & Sons\nRoofing in Ottawa\nRoofs that last\nCall us',
    );
  });
});

describe('extractLinks', () => {
  it('resolves relative links against <base> or the page URL; http(s) only', () => {
    const links = extractLinks(
      `<a href="/contact#map">Contact <b>us</b></a><a href="tel:123">call</a>
       <a href="mailto:a@b.c">mail</a><a href="book.html" aria-label="Book now"></a>`,
      'https://acme.com/en/',
    );
    expect(links).toEqual([
      { url: 'https://acme.com/contact', text: 'Contact us' },
      { url: 'https://acme.com/en/book.html', text: 'Book now' },
    ]);
    expect(
      extractLinks(
        '<base href="https://acme.com/fr/"><a href="x">x</a>',
        'https://acme.com/',
      )[0].url,
    ).toBe('https://acme.com/fr/x');
  });
});
