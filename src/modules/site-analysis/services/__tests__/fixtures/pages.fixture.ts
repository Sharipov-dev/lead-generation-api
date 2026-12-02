/** Hand-written pages modelled on real small-business sites. */

const LOREM =
  'We are a family dental practice serving the community for over twenty years. Our team offers cleanings, fillings, crowns, implants and emergency care. ';

/** WordPress dental clinic: rich text, nav, footer, pixels, Jane booking. */
export const WORDPRESS_HOME = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="WordPress 6.5.2">
  <meta name="description" content="Smile Dental &amp; Implants in Toronto">
  <title>Smile Dental &#8211; Toronto Dentist</title>
  <link rel="stylesheet" href="/wp-content/themes/smile/style.css">
  <script async src="https://www.googletagmanager.com/gtag/js?id=AW-123456789"></script>
  <script>gtag('config', 'AW-123456789');</script>
  <script>!function(f,b,e,v,n,t,s){}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '1234567890');</script>
  <style>.hero{color:red}</style>
</head>
<body>
  <nav><ul><li><a href="/">Home</a></li><li><a href="/about-us/">About</a></li><li><a href="/contact-us/">Contact Us</a></li><li><a href="https://smiledental.janeapp.com/">Book Online</a></li></ul></nav>
  <main>
    <h1>Welcome to Smile Dental</h1>
    <p>${LOREM.repeat(8)}</p>
    <p>Email us: <a href="mailto:Info@SmileDental.ca?subject=Hello">Info@SmileDental.ca</a></p>
    <iframe src="https://www.youtube.com/embed/abc123" title="Tour"></iframe>
  </main>
  <footer>
    <a href="https://www.facebook.com/smiledentalto/">Facebook</a>
    <a href="https://instagram.com/smiledental.to?hl=en">Instagram</a>
    <p>&copy; 2019 - 2024 Smile Dental. All rights reserved.</p>
  </footer>
</body>
</html>`;

/** Contact page linked from WORDPRESS_HOME. */
export const WORDPRESS_CONTACT = `<html><head><title>Contact</title></head><body>
<h1>Contact us</h1>
<p>Front desk: <a href="mailto:frontdesk@smiledental.ca">frontdesk@smiledental.ca</a></p>
<p>123 Main St, Toronto ON. Open Monday to Friday.</p>
<a href="https://www.linkedin.com/company/smile-dental-toronto/">LinkedIn</a>
</body></html>`;

/** Wix site that renders everything with JavaScript: almost no text. */
export const WIX_THIN_HOME = `<!DOCTYPE html><html><head>
<meta name="generator" content="Wix.com Website Builder">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Roof Masters</title>
<script src="https://static.parastorage.com/services/wix-thunderbolt/dist/main.js"></script>
<script>window.sentryDsn = "https://605a7baede844d278b89dc95ae0a9123@sentry-next.wixpress.com/68";</script>
</head><body><div id="SITE_CONTAINER"></div><p>Loading…</p></body></html>`;

/** Cloudflare challenge page. */
export const CLOUDFLARE_CHALLENGE = `<!DOCTYPE html><html><head><title>Just a moment...</title></head>
<body><div id="challenge"><script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script></div></body></html>`;

/** Plain HTML page with enough text to be "ok". */
export function richPage(extra = ''): string {
  return `<html><head><title>Acme Roofing</title></head><body>
<h1>Acme Roofing</h1><p>${LOREM.repeat(10)}</p>${extra}</body></html>`;
}
