import { decodeCloudflareEmail, extractEmails } from '../emails.js';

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
