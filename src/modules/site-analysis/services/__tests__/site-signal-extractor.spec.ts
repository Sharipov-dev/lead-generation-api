import {
  MAX_EXTRA_PAGE_TEXT_CHARS,
  MAX_TEXT_CHARS,
} from '../../site-analysis.constants.js';
import {
  combinePageTexts,
  estimateTokens,
  extractSiteSignals,
  truncateText,
} from '../site-signal-extractor.js';
import {
  WIX_THIN_HOME,
  WORDPRESS_CONTACT,
  WORDPRESS_HOME,
} from './fixtures/pages.fixture.js';

const NOW = new Date('2026-12-02T00:00:00Z');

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
