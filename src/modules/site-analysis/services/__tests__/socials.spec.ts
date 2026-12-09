import { extractSocials } from '../socials.js';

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
