import {
  isNonSiteHost,
  isSharedSiteHost,
  parseWebsite,
  registrableDomain,
} from '../domains.js';

describe('parseWebsite', () => {
  it('gives the host in lower case, without www and the trailing dot', () => {
    expect(parseWebsite('https://www.Foo.com/x')?.host).toBe('foo.com');
    expect(parseWebsite('WWW2.foo.com.')?.host).toBe('foo.com');
    expect(parseWebsite('shop.foo.com')?.url.toString()).toBe(
      'https://shop.foo.com/',
    );
  });

  it('refuses what is not an http(s) address of a named host', () => {
    for (const value of [
      '',
      '  ',
      'ftp://foo.com',
      'http://192.168.0.1/',
      'http://[::1]/',
      'localhost',
    ]) {
      expect(parseWebsite(value)).toBeNull();
    }
  });
});

describe('registrableDomain', () => {
  it('drops subdomains and keeps public second-level suffixes', () => {
    expect(registrableDomain('shop.foo.com')).toBe('foo.com');
    expect(registrableDomain('a.foo.co.uk')).toBe('foo.co.uk');
    expect(registrableDomain('clinic.on.ca')).toBe('clinic.on.ca');
    expect(registrableDomain('foo.ca')).toBe('foo.ca');
  });
});

describe('host kinds', () => {
  it('knows hosts that are not a business site', () => {
    for (const host of [
      'facebook.com',
      'm.facebook.com',
      'google.ca',
      'sites.google.com',
      'maps.google.co.uk',
      'tripadvisor.ca',
    ]) {
      expect(isNonSiteHost(host)).toBe(true);
    }
    expect(isNonSiteHost('notfacebook.com')).toBe(false);
  });

  it('treats booking pages as not a site: one host serves many businesses', () => {
    for (const host of [
      'smile.janeapp.com',
      'vagaro.com',
      'calendly.com',
      'fresha.com',
      'x.setmore.com',
    ]) {
      expect(isNonSiteHost(host)).toBe(true);
    }
  });

  it('knows site builders with one business per subdomain', () => {
    for (const host of [
      'foo.wixsite.com',
      'foo.myshopify.com',
      'foo.ueniweb.com',
      'foo.github.io',
    ]) {
      expect(isSharedSiteHost(host)).toBe(true);
    }
    expect(isSharedSiteHost('foo.com')).toBe(false);
  });
});
