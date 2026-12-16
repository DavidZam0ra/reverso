// Renders the provisional app icons (lime "R" on the Pista background) to PNG.
// Usage: node scripts/generate-icons.mjs
import { chromium } from "@playwright/test";

const ICONS = [
  { file: "public/icons/icon-192.png", size: 192, padding: 0.12 },
  { file: "public/icons/icon-512.png", size: 512, padding: 0.12 },
  // Maskable icons keep the glyph inside the central 80% safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, padding: 0.24 },
  { file: "public/icons/apple-touch-icon.png", size: 180, padding: 0.12 },
];

const browser = await chromium.launch();
for (const { file, size, padding } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = Math.round(size * (1 - padding * 2));
  await page.setContent(`
    <body style="margin:0;width:${size}px;height:${size}px;background:#0D0F12;display:grid;place-items:center">
      <div style="width:${inner}px;height:${inner}px;border-radius:${Math.round(inner * 0.22)}px;background:#C8F53A;
                  display:grid;place-items:center;font:700 ${Math.round(inner * 0.68)}px/1 Arial,Helvetica,sans-serif;
                  color:#0D0F12;letter-spacing:-0.04em">R</div>
    </body>`);
  await page.screenshot({ path: file, omitBackground: false });
  await page.close();
}
await browser.close();
