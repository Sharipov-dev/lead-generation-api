import { isSameSite, resolveSiteTarget } from '../site-domain.js';

describe('resolveSiteTarget', () => {
  it('registrable domain, lowercase, without www; scheme added when missing', () => {
    expect(resolveSiteTarget('http://www.YorkDental.ca/en/#top')).toEqual({
      domain: 'yorkdental.ca',
      url: 'http://www.yorkdental.ca/en/',
    });
    expect(resolveSiteTarget('shop.acme.com')).toEqual({
      domain: 'acme.com',
      url: 'https://shop.acme.com/',
    });
    expect(resolveSiteTarget('https://a.acme.co.uk')?.domain).toBe(
      'acme.co.uk',
    );
    expect(resolveSiteTarget('https://dental.on.ca')?.domain).toBe(
      'dental.on.ca',
    );
  });

  it('drops tracking parameters added by Google listings', () => {
    expect(
      resolveSiteTarget(
        'https://acme.com/?utm_source=GMB_Listing&utm_medium=organic&lang=fr&gclid=x',
      )?.url,
    ).toBe('https://acme.com/?lang=fr');
  });

  it('booking pages are not a site: two businesses must never share one analysis', () => {
    expect(resolveSiteTarget('https://smiledental.janeapp.com/')).toBeNull();
    expect(resolveSiteTarget('https://www.vagaro.com/acmesalon')).toBeNull();
    expect(resolveSiteTarget('calendly.com/acme')).toBeNull();
  });

  it('shared builder hosts keep the subdomain', () => {
    expect(resolveSiteTarget('https://acme.ueniweb.com/')?.domain).toBe(
      'acme.ueniweb.com',
    );
    expect(resolveSiteTarget('https://acmeroof.wixsite.com/home')?.domain).toBe(
      'acmeroof.wixsite.com',
    );
    expect(resolveSiteTarget('acme.square.site')?.domain).toBe(
      'acme.square.site',
    );
  });

  it.each([
    'https://www.facebook.com/acme',
    'https://instagram.com/acme',
    'https://linktr.ee/acme',
    'https://sites.google.com/view/acme',
    'https://www.google.ca/maps/place/acme',
    'https://g.page/acme',
    'https://acme.business.site',
    'https://www.yelp.ca/biz/acme',
  ])('skips non-sites: %s', (website) => {
    expect(resolveSiteTarget(website)).toBeNull();
  });

  it.each([
    '',
    'not a url',
    'ftp://acme.com',
    'http://192.168.0.1',
    'localhost',
  ])('invalid: %j', (website) => expect(resolveSiteTarget(website)).toBeNull());
});

describe('isSameSite', () => {
  it('compares registrable domains', () => {
    expect(isSameSite('https://www.acme.com/', 'http://acme.com/contact')).toBe(
      true,
    );
    expect(isSameSite('https://acme.com/', 'https://book.acme.com/')).toBe(
      true,
    );
    expect(isSameSite('https://acme.com/', 'https://acme.janeapp.com/')).toBe(
      false,
    );
  });
});
