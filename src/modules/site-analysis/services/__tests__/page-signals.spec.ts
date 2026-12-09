import {
  detectAdPixels,
  detectBookingTools,
  detectPlatform,
  detectVideo,
  extractFooterYear,
  isMobileReady,
} from '../page-signals.js';

const NOW = new Date('2026-12-02T00:00:00Z');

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
