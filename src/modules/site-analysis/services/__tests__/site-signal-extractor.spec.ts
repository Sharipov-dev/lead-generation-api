import {
  MAX_EXTRA_PAGE_TEXT_CHARS,
  MAX_TEXT_CHARS,
} from '../../site-analysis.constants.js';
import {
  combinePageTexts,
  decodeCloudflareEmail,
  decodeEntities,
  detectAdPixels,
  detectBookingTools,
  detectPlatform,
  detectVideo,
  estimateTokens,
  extractEmails,
  extractFooterYear,
  extractLinks,
  extractSiteSignals,
  extractSocials,
  extractVisibleText,
  isMobileReady,
  truncateText,
} from '../site-signal-extractor.js';
import {
  WIX_THIN_HOME,
  WORDPRESS_CONTACT,
  WORDPRESS_HOME,
} from './fixtures/pages.fixture.js';

const NOW = new Date('2026-12-02T00:00:00Z');

describe('decodeEntities', () => {
  it('decodes named, decimal and hex entities; leaves unknown ones', () => {
    expect(decodeEntities('A &amp; B &#8211; C &#x40; &copy; &bogus;')).toBe(
      'A & B – C @ © &bogus;',
    );
  });
});

describe('extractEmails', () => {
  it('reads mailto links (query dropped, URL-decoded) and lowercases', () => {
    expect(
      extractEmails('<a href="mailto:Info%40Clinic.CA?subject=Hi">write</a>'),
    ).toEqual(['info@clinic.ca']);
  });

  it('finds emails in text, entity-encoded and JSON-escaped, deduped', () => {
    const html = `
      <p>Write to office@roofco.com or OFFICE@roofco.com.</p>
      <p>billing&#64;roofco.com</p>
      <script>{"email":"\\u003esales\\u0040roofco.com"}</script>`;
    expect(extractEmails(html)).toEqual([
      'office@roofco.com',
      'billing@roofco.com',
      'sales@roofco.com',
    ]);
  });

  it('decodes Cloudflare-protected emails', () => {
    // "hi@x.co" XOR 0x42
    const hex =
      '42' +
      Array.from('hi@x.co')
        .map((c) => (c.charCodeAt(0) ^ 0x42).toString(16).padStart(2, '0'))
        .join('');
    expect(decodeCloudflareEmail(hex)).toBe('hi@x.co');
    expect(
      extractEmails(
        `<a href="/cdn-cgi/l/email-protection#${hex}"><span data-cfemail="${hex}">[email&#160;protected]</span></a>`,
      ),
    ).toEqual(['hi@x.co']);
  });

  it('drops image names, sentry/wixpress keys, example and placeholder addresses', () => {
    const html = `
      <img srcset="logo@2x.png 2x, hero@3x.webp 3x">
      <script>dsn="https://605a7baede844d278b89dc95ae0a9123@o12345.ingest.sentry.io/1"</script>
      <script>"https://abc@sentry-next.wixpress.com/68"</script>
      <p>john@example.com, name@yourdomain.com, your@email.com, you@company.com</p>
      <p>real@dentist.ca</p>`;
    expect(extractEmails(html)).toEqual(['real@dentist.ca']);
  });
});

describe('extractSocials', () => {
  it('picks the first profile per network and canonicalises the URL', () => {
    const html = `
      <a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
      <a href="https://m.facebook.com/AcmeRoofing/?ref=bookmarks">fb</a>
      <a href="https://www.instagram.com/p/Cx123/">post</a>
      <a href="https://instagram.com/acme.roofing/">ig</a>
      <a href="https://ca.linkedin.com/company/acme-roofing">li</a>
      <a href="https://www.tiktok.com/@acmeroof?lang=en">tt</a>
      <a href="https://www.youtube.com/embed/xyz">embed</a>
      <a href="https://www.youtube.com/@AcmeRoofing/videos">yt</a>
      <a href="https://twitter.com/intent/tweet?text=x">tweet</a>
      <a href="https://twitter.com/acmeroof">tw</a>`;
    expect(extractSocials(html)).toEqual({
      facebook: 'https://facebook.com/AcmeRoofing',
      instagram: 'https://instagram.com/acme.roofing',
      linkedin: 'https://linkedin.com/company/acme-roofing',
      tiktok: 'https://tiktok.com/@acmeroof',
      youtube: 'https://youtube.com/@AcmeRoofing',
      x: 'https://x.com/acmeroof',
    });
  });

  it('reads JSON-escaped sameAs links and facebook profile.php ids', () => {
    const html = `<script type="application/ld+json">{"sameAs":["https:\\/\\/www.facebook.com\\/profile.php?id=10001234&ref=x","https:\\/\\/x.com\\/acme_co"]}</script>`;
    expect(extractSocials(html)).toEqual({
      facebook: 'https://facebook.com/profile.php?id=10001234',
      x: 'https://x.com/acme_co',
    });
  });

  it('ignores pixels, xmlns and lookalike hosts', () => {
    const html = `
      <html xmlns:fb="http://www.facebook.com/2008/fbml">
      <img src="https://www.facebook.com/tr?id=123&ev=PageView">
      <a href="https://dropbox.com/foo">box</a><a href="https://wix.com/bar">wix</a>`;
    expect(extractSocials(html)).toEqual({});
  });
});

describe('detectBookingTools', () => {
  it.each([
    ['<a href="https://calendly.com/acme/30min">', 'calendly'],
    ['<a href="https://booksy.com/en-ca/123_acme">', 'booksy'],
    ['<a href="https://www.fresha.com/a/acme">', 'fresha'],
    ['<a href="https://acmedental.janeapp.com/">', 'jane'],
    [
      '<script src="//www.opentable.ca/widget/reservation/loader"></script>',
      'opentable',
    ],
    ['<a href="https://squareup.com/appointments/book/abc">', 'square'],
    ['<a href="https://acme.as.me/schedule">', 'acuity'],
    [
      '<iframe src="https://app.acuityscheduling.com/schedule.php?owner=1">',
      'acuity',
    ],
    ['<a href="https://acme.setmore.com">', 'setmore'],
    ['<a href="https://www.vagaro.com/acme">', 'vagaro'],
    [
      '<script src="https://widgets.mindbodyonline.com/javascripts/healcode.js">',
      'mindbody',
    ],
    ['<a href="https://app.nexhealth.com/appt/acme">', 'nexhealth'],
    ['<a href="https://www.localmed.com/dentists/acme">', 'localmed'],
    ['<a href="https://clientportal.dentrixascend.com/book">', 'dentrix'],
    ['<a href="https://clienthub.getjobber.com/booking/abc">', 'jobber'],
    ['<a href="https://book.housecallpro.com/book/acme">', 'housecallpro'],
  ])('%s → %s', (html, tool) => {
    expect(detectBookingTools(html)).toEqual([tool]);
  });

  it('falls back to "generic" on booking text, menus included', () => {
    expect(
      detectBookingTools('<nav><a href="/appt">Book an Appointment</a></nav>'),
    ).toEqual(['generic']);
    expect(detectBookingTools('<p>Prendre rendez-vous en ligne</p>')).toEqual([
      'generic',
    ]);
  });

  it('does not treat scripts or unrelated "book" words as booking', () => {
    expect(
      detectBookingTools(
        '<script>var t="book now"</script><p>Read our e-book about roofs</p>',
      ),
    ).toEqual([]);
  });
});

describe('detectAdPixels', () => {
  it('finds Google Ads, GTM, Meta, TikTok and LinkedIn tags', () => {
    const html = `
      <script>gtag('config', 'AW-987654321');</script>
      <script src="https://www.googletagmanager.com/gtm.js?id=GTM-ABC123"></script>
      <script>fbq('init', '1234');</script>
      <script>ttq.load('C123');</script>
      <script>_linkedin_partner_id = "123";</script>`;
    expect(detectAdPixels(html)).toEqual([
      'google_ads',
      'gtm',
      'meta',
      'tiktok',
      'linkedin',
    ]);
  });

  it('plain Google Analytics is not an ad pixel', () => {
    expect(
      detectAdPixels(`<script>gtag('config', 'G-ABCDEF123');</script>`),
    ).toEqual([]);
  });
});

describe('detectVideo', () => {
  it.each([
    '<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>',
    '<iframe src="https://player.vimeo.com/video/123"></iframe>',
    '<video autoplay muted><source src="/hero.mp4"></video>',
  ])('%s', (html) => expect(detectVideo(html)).toBe(true));

  it('a link to a YouTube channel is not a video', () => {
    expect(detectVideo('<a href="https://youtube.com/@acme">YouTube</a>')).toBe(
      false,
    );
  });
});

describe('isMobileReady', () => {
  it('needs a viewport with width=device-width, any attribute order', () => {
    expect(
      isMobileReady(
        `<meta content="width=device-width, initial-scale=1" name="viewport">`,
      ),
    ).toBe(true);
    expect(isMobileReady(`<meta name="viewport" content="width=1024">`)).toBe(
      false,
    );
    expect(isMobileReady('<html><head></head></html>')).toBe(false);
  });
});

describe('extractFooterYear', () => {
  it.each([
    ['<footer>&copy; 2024 Acme Inc.</footer>', 2024],
    ['<footer>Copyright © 2015–2023 Acme</footer>', 2023],
    ['<footer>© Copyright Acme Roofing Ltd 2021</footer>', 2021],
    ['<footer>&copy 2018 Acme</footer>', 2018],
    ['<p>© 2010 old</p><footer>© 2025 new</footer>', 2025],
  ])('%s → %d', (html, year) => {
    expect(extractFooterYear(html, NOW)).toBe(year);
  });

  it('null without a notice or with an impossible year', () => {
    expect(extractFooterYear('<p>Since 1998</p>', NOW)).toBeNull();
    expect(extractFooterYear('<footer>© 2099</footer>', NOW)).toBeNull();
  });
});

describe('detectPlatform', () => {
  it.each([
    ['<meta name="generator" content="WordPress 6.4">', 'wordpress'],
    ['<link href="/wp-content/themes/x/style.css">', 'wordpress'],
    ['<meta name="generator" content="Wix.com Website Builder">', 'wix'],
    ['<img src="https://static.wixstatic.com/media/a.jpg">', 'wix'],
    [
      '<link href="https://static1.squarespace.com/static/x.css">',
      'squarespace',
    ],
    [
      '<script src="https://cdn.shopify.com/s/files/1/x.js"></script>',
      'shopify',
    ],
    ['<html data-wf-page="abc" data-wf-site="def">', 'webflow'],
    ['<img src="https://img1.wsimg.com/isteam/ip/x.jpg">', 'godaddy'],
    ['<link href="https://cdn2.editmysite.com/css/sites.css">', 'weebly'],
    [
      '<script id="__NEXT_DATA__" type="application/json">{}</script>',
      'nextjs',
    ],
  ])('%s → %s', (html, platform) => {
    expect(detectPlatform(html)).toBe(platform);
  });

  it('WordPress wins over a GoDaddy CDN; unknown → null', () => {
    expect(
      detectPlatform(
        '<img src="https://img1.wsimg.com/x.jpg"><link href="/wp-content/x.css">',
      ),
    ).toBe('wordpress');
    expect(detectPlatform('<html><body>hand-made</body></html>')).toBeNull();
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

describe('text budget', () => {
  it('truncateText cuts at a word boundary', () => {
    expect(truncateText('alpha beta gamma', 12)).toBe('alpha beta');
    expect(truncateText('short', 12)).toBe('short');
  });

  it('caps the combined text; extra pages keep their share', () => {
    const text = combinePageTexts([
      { kind: 'home', text: 'home '.repeat(5000) },
      { kind: 'contact', text: 'contact '.repeat(1000) },
    ]);
    expect(text.length).toBeLessThanOrEqual(MAX_TEXT_CHARS);
    expect(text).toContain('## Home page\n');
    const contact = text.split('## Contact page\n')[1];
    expect(contact.length).toBeGreaterThan(MAX_EXTRA_PAGE_TEXT_CHARS * 0.8);
    expect(contact.length).toBeLessThanOrEqual(MAX_EXTRA_PAGE_TEXT_CHARS);
  });

  it('estimates tokens as chars / 4', () => {
    expect(estimateTokens('a'.repeat(4001))).toBe(1001);
  });
});

describe('extractSiteSignals', () => {
  it('merges signals of the home and contact pages', () => {
    const signals = extractSiteSignals(
      [
        { kind: 'home', url: 'https://smiledental.ca/', html: WORDPRESS_HOME },
        {
          kind: 'contact',
          url: 'https://smiledental.ca/contact-us/',
          html: WORDPRESS_CONTACT,
        },
      ],
      NOW,
    );
    expect(signals).toMatchObject({
      platform: 'wordpress',
      emails: ['info@smiledental.ca', 'frontdesk@smiledental.ca'],
      socials: {
        facebook: 'https://facebook.com/smiledentalto',
        instagram: 'https://instagram.com/smiledental.to',
        linkedin: 'https://linkedin.com/company/smile-dental-toronto',
      },
      bookingTools: ['jane'],
      adPixels: ['google_ads', 'meta'],
      hasVideo: true,
      mobileReady: true,
      footerYear: 2024,
    });
    expect(signals.text).toMatch(
      /^## Home page\nSmile Dental – Toronto Dentist\n/,
    );
    expect(signals.text).toContain('## Contact page\nContact');
    expect(signals.text).not.toContain('fbq(');
    expect(signals.textTokens).toBe(Math.ceil(signals.text!.length / 4));
  });

  it('a JS-only page yields almost nothing and no noise emails', () => {
    const signals = extractSiteSignals(
      [{ kind: 'home', url: 'https://roof.ca/', html: WIX_THIN_HOME }],
      NOW,
    );
    expect(signals).toMatchObject({
      platform: 'wix',
      emails: [],
      bookingTools: [],
      mobileReady: true,
      footerYear: null,
    });
  });

  it('no pages → empty signals', () => {
    expect(extractSiteSignals([], NOW)).toMatchObject({
      emails: [],
      mobileReady: null,
      text: null,
      textTokens: null,
    });
  });
});
