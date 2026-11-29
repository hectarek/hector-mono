// Renders the site's images with headless Chrome (KTD5): public/previews/<slug>-<PREVIEW_VERSION>.png
// for every card in PREVIEW_CARDS, from docs/preview-card.html, and the site's icons,
// app/favicon.ico and app/apple-icon.png, from docs/site-icon.html. Each sticker is the site's
// own Sticker component rendered to markup, so the images and the pages draw the same art. A
// next/og route would need inline styles, which the design lint bans
// (docs/solutions/developer-experience/next-og-images-ship-as-files-made-once.md). It records
// what each preview was drawn from in scripts/previews-drawn.json.
//
// From apps/personal-finance, with Google Chrome installed, outside the Claude Code sandbox
// (Chrome can't create its profile or socket inside it, and the card loads Google Fonts):
//   bun scripts/render-previews.ts
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Sticker } from "@/app/_components/sticker";
import { PREVIEW_CARDS } from "@/src/content/pages";
import { PREVIEW_VERSION, SITE_NAME } from "@/src/site";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const APP = join(import.meta.dir, "..");
const OUT = join(APP, "public/previews");
const CARD = readFileSync(join(APP, "docs/preview-card.html"), "utf8");
const ICON = readFileSync(join(APP, "docs/site-icon.html"), "utf8");

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (html, [key, value]) => html.replaceAll(`__${key}__`, value),
    template,
  );
}

// Screenshots one filled template into a PNG and returns its bytes. The page is written to a
// temporary folder beside its own Chrome profile.
function screenshot(
  html: string,
  { width, height, scale }: { width: number; height: number; scale: number },
): Uint8Array {
  const dir = mkdtempSync(join(tmpdir(), "site-image-"));
  const page = join(dir, "page.html");
  const png = join(dir, "shot.png");
  writeFileSync(page, html);
  const run = Bun.spawnSync([
    CHROME,
    "--headless=new",
    `--user-data-dir=${join(dir, "profile")}`,
    "--hide-scrollbars",
    `--force-device-scale-factor=${scale}`,
    `--window-size=${width},${height}`,
    "--virtual-time-budget=4000",
    `--screenshot=${png}`,
    `file://${page}`,
  ]);
  if (run.exitCode !== 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`Chrome failed: ${run.stderr.toString()}`);
  }
  const bytes = new Uint8Array(readFileSync(png));
  rmSync(dir, { recursive: true, force: true });
  return bytes;
}

// Chrome's screenshots are RGB, and Next refuses an .ico whose PNGs aren't RGBA. This decodes
// an 8-bit RGB PNG, adds an opaque alpha channel and encodes it again; an RGBA one comes back as
// it is.
function withAlpha(png: Uint8Array): Uint8Array {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (png[24] !== 8 || png[25] !== 2) return png;
  const idat: Uint8Array[] = [];
  for (let at = 8; at < png.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (type === "IDAT") idat.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 3;
  const rgb = new Uint8Array(height * stride);
  const rgba = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x] ?? 0;
      const left = x >= 3 ? (rgb[y * stride + x - 3] ?? 0) : 0;
      const up = y > 0 ? (rgb[(y - 1) * stride + x] ?? 0) : 0;
      const corner = x >= 3 && y > 0 ? (rgb[(y - 1) * stride + x - 3] ?? 0) : 0;
      const guess = left + up - corner;
      const [da, db, dc] = [
        Math.abs(guess - left),
        Math.abs(guess - up),
        Math.abs(guess - corner),
      ];
      const paeth = da <= db && da <= dc ? left : db <= dc ? up : corner;
      const predictor = [0, left, up, (left + up) >> 1, paeth][filter] ?? 0;
      rgb[y * stride + x] = (value + predictor) & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const out = y * (1 + width * 4) + 1 + x * 4;
      rgba.set(rgb.subarray(y * stride + x * 3, y * stride + x * 3 + 3), out);
      rgba[out + 3] = 255;
    }
  }
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const chunkView = new DataView(out.buffer);
    chunkView.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    chunkView.setUint32(
      8 + data.length,
      crc32(out.subarray(4, 8 + data.length)),
    );
    return out;
  };
  const header = new Uint8Array(png.subarray(16, 29));
  header[9] = 6;
  return Buffer.concat([
    png.subarray(0, 8),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rgba)),
    chunk("IEND", new Uint8Array()),
  ]);
}

// An .ico file of PNG images, one per size: a 6-byte header, a 16-byte entry per image, then
// the PNGs themselves.
function ico(images: readonly { size: number; png: Uint8Array }[]): Uint8Array {
  const header = 6 + 16 * images.length;
  const total = images.reduce((sum, image) => sum + image.png.length, header);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  let offset = header;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index;
    view.setUint8(entry, size);
    view.setUint8(entry + 1, size);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, png.length, true);
    view.setUint32(entry + 12, offset, true);
    out.set(png, offset);
    offset += png.length;
  });
  return out;
}

const wanted = new Set(
  PREVIEW_CARDS.map((card) => `${card.slug}-${PREVIEW_VERSION}.png`),
);
for (const file of readdirSync(OUT)) {
  if (!wanted.has(file)) rmSync(join(OUT, file));
}

for (const card of PREVIEW_CARDS) {
  const sticker = card.look.sticker
    ? renderToStaticMarkup(
        createElement(Sticker, {
          name: card.look.sticker,
          width: 196,
          lean: "left",
        }),
      )
    : "";
  const html = fill(CARD, {
    FIELD: card.look.field,
    STICKER: sticker,
    SITE: escapeHtml(SITE_NAME),
    TITLE: escapeHtml(card.title),
    LINE: escapeHtml(card.line),
  });
  writeFileSync(
    join(OUT, `${card.slug}-${PREVIEW_VERSION}.png`),
    screenshot(html, { width: 600, height: 315, scale: 2 }),
  );
}
// What each preview was drawn from, so tests/previews.test.ts fails when a page's title, line
// or look changes and its preview isn't drawn again.
writeFileSync(
  join(APP, "scripts/previews-drawn.json"),
  `${JSON.stringify(PREVIEW_CARDS, null, 2)}\n`,
);
console.log(`Rendered ${PREVIEW_CARDS.length} previews into ${OUT}`);

const jar = renderToStaticMarkup(
  createElement(Sticker, { name: "jar", width: 108, lean: "left" }),
);
const icon = (size: number) =>
  screenshot(fill(ICON, { ZOOM: String(size / 180), STICKER: jar }), {
    width: size,
    height: size,
    scale: 1,
  });
writeFileSync(join(APP, "app/apple-icon.png"), icon(180));
writeFileSync(
  join(APP, "app/favicon.ico"),
  ico([16, 32, 48].map((size) => ({ size, png: withAlpha(icon(size)) }))),
);
console.log("Rendered app/apple-icon.png and app/favicon.ico");
