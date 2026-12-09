import { parseSkipList } from '../skip-list-parser.js';

describe('parseSkipList', () => {
  it('detects names, domains and Google Maps links, skipping blank lines', () => {
    const items = parseSkipList(
      [
        'Joe’s Plumbing',
        '',
        'https://www.Acme.ca/contact',
        'maps.app.goo.gl/abc123',
        '   ',
        'https://www.google.com/maps/place/Foo',
      ].join('\n'),
    );

    expect(items).toEqual([
      { name: 'Joe’s Plumbing' },
      { domain: 'www.acme.ca' },
      { mapsUrl: 'https://maps.app.goo.gl/abc123' },
      { mapsUrl: 'https://www.google.com/maps/place/Foo' },
    ]);
  });

  it('takes the first CSV column and handles CRLF', () => {
    expect(parseSkipList('acme.io,Acme Inc,Toronto\r\nBob Bakery,ON')).toEqual([
      { domain: 'acme.io' },
      { name: 'Bob Bakery' },
    ]);
  });
});
