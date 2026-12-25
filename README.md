# QR Tools Hub

Free online QR code generators that run entirely in the browser.
Live site: **https://huain12.github.io/qr-tools/**

Every code is **static** — content is encoded directly into the pattern, so
there is no tracking, no expiry and no sign-up. Nothing you type (Wi-Fi
passwords, contact details, bulk lists) ever leaves your device.

## Tools

| Tool | What it does |
| --- | --- |
| Website URL QR Code | Link any website, menu or profile |
| Text to QR Code | Plain-text messages that display when scanned |
| Wi-Fi QR Code | Guests join Wi-Fi with one scan (WPA/WEP/open, hidden SSID) |
| Email QR Code | Pre-addressed email with subject and body |
| WhatsApp QR Code | wa.me chat link with pre-filled message |
| Phone Number QR Code | Tap-to-call tel: code |
| SMS QR Code | Pre-filled text message |
| vCard Contact QR Code | Full contact card saved to the phone |
| Google Maps Location QR Code | Place/address or exact coordinates |
| Custom Color QR Code | Brand colors, dot/rounded styles, contrast warnings |
| QR Code with Logo | Center logo with level-H error correction |
| Bulk QR Code Generator | Up to 200 codes from lines/CSV, ZIP of PNGs |

## Editor features

- Live preview while typing
- Foreground/background color pickers + preset palettes
- Sizes 256 / 512 / 1024 / 2048 px plus custom (64–4096)
- Margin (quiet zone) control, error correction L/M/Q/H
- Square, dot and rounded module styles
- Local logo upload with adjustable size
- PNG and SVG download, copy encoded content, reset/clear
- Contrast / margin / logo-size warnings
- Built-in scan test (jsQR, lazy-loaded) that decodes your design
- Dark/light mode with saved preference, instant tool search

## Technology

Pure HTML, CSS and vanilla JavaScript. No backend, no build step.
Relative paths throughout, so it works under any GitHub Pages project URL.

- QR generation: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
  by Kazuhiko Arase (MIT) — vendored in `assets/vendor/qrcode.js`
- Scan test decoder: [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) —
  vendored in `assets/vendor/jsQR.js`, loaded only when the test runs
- Bulk ZIP: small vanilla store-method ZIP writer (`assets/js/zip.js`)

See `THIRD-PARTY-LICENSES.md` for full notices.

## Deployment (GitHub Pages)

1. Create a public repository named `qr-tools`.
2. Add `.github/workflows/extract.yml` (extracts `qr-tools.zip` to the repo
   root, deletes the zip and commits), then upload `qr-tools.zip`.
   Alternatively, copy the contents of this folder to the repo root directly.
3. In **Settings → Pages**, choose *Deploy from a branch*, branch `main`,
   folder `/ (root)`.
4. The site appears at `https://<username>.github.io/qr-tools/` within a
   minute or two.

## Google Search Console

1. Open [Search Console](https://search.google.com/search-console) and add a
   **URL-prefix** property: `https://huain12.github.io/qr-tools/`
2. Verify with the **HTML file** method: download the verification file,
   place it in the repository root, redeploy, then click Verify.
3. Go to **Sitemaps**, submit `sitemap.xml`, and confirm the status changes
   from "Couldn't fetch" to Success after Google's first read.
4. Use **URL Inspection → Request indexing** for the homepage and key tools.

## Bing Webmaster Tools

1. Open [Bing Webmaster Tools](https://www.bing.com/webmasters) and choose
   **Import from Google Search Console** (fastest), or add the site manually
   and verify with the XML file / meta tag method.
2. Submit `https://huain12.github.io/qr-tools/sitemap.xml` under **Sitemaps**.
3. Check **URL Inspection** after a few days to confirm indexing.

## Advertising

Adsterra only (no Monetag). Ten responsive banner slots per page load in
isolated iframes via `assets/ads-config.js`, plus one Popunder and one
Social Bar. Slots are labeled "Advertisement" and kept clear of all
generate/copy/download buttons. To change codes, edit `assets/ads-config.js`
only — no page edits needed.

## License

Site code: MIT (see `LICENSE`). Third-party notices in
`THIRD-PARTY-LICENSES.md`. QR Code is a registered trademark of
DENSO WAVE INCORPORATED.
