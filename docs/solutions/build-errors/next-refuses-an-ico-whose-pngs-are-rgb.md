---
title: "Next refuses an app/favicon.ico whose PNGs are RGB, and headless Chrome's screenshots are RGB"
date: 2026-11-29
category: build-errors
module: "apps/personal-finance, and any app here that generates its app/favicon.ico from screenshots"
problem_type: build_error
component: frontend
symptoms:
  - "`next build` stops with `Processing image failed` and `Format error decoding Ico: The PNG is not in RGBA format!` on ./app/favicon.ico"
  - "`file app/favicon.ico` reports `8-bit/color RGB` for the PNGs inside it"
root_cause: wrong_api
resolution_type: code_fix
severity: medium
retire_when: "Next decodes RGB PNGs inside an .ico, or Chrome's --screenshot writes RGBA; rebuild with an RGB favicon.ico to check"
tags: [nextjs, favicon, ico, png, rgba, headless-chrome, screenshot, turbopack, metadata-files]
---

# Next refuses an app/favicon.ico whose PNGs are RGB, and headless Chrome's screenshots are RGB

## Problem

`apps/personal-finance` draws its site icon as HTML and screenshots it with headless Chrome (`apps/personal-finance/scripts/render-previews.ts`), then packs the screenshots into `apps/personal-finance/app/favicon.ico`. `next build` (Next 16.4.6, Turbopack) refused the file, so the whole build failed. `apps/personal-finance/app/apple-icon.png`, made the same way, was accepted.

## Symptoms

- The build ends with:

  ```text
  Error: Turbopack build failed with 1 error:
  ./apps/personal-finance/app/favicon.ico
  Error: Processing image failed
  - Format error decoding Ico: The PNG is not in RGBA format!
  ```

- `file app/favicon.ico` lists each embedded image as `PNG image data, … 8-bit/color RGB`.

## What Didn't Work

- `--default-background-color=00000000` on Chrome, with a page whose corners were transparent (`border-radius` on the body over a transparent `<html>`). Chrome's `--screenshot` still wrote 8-bit RGB PNGs (PNG colour type 2), with the corners filled in.

## Solution

Rewrite each screenshot as RGBA before packing it. `withAlpha()` in `apps/personal-finance/scripts/render-previews.ts` uses only `node:zlib`, which Bun provides with `crc32`, `inflateSync` and `deflateSync`:

1. Read width and height from IHDR. Return the PNG unchanged unless it is 8-bit RGB (byte 24 is `8`, byte 25 is `2`).
2. Concatenate the IDAT chunks and `inflateSync` them.
3. Undo each scanline's filter (None, Sub, Up, Average, Paeth; 3 bytes per pixel), then write the row out as RGBA with alpha 255, filter byte 0.
4. `deflateSync` the new rows and write the signature, an IHDR with colour type `6`, one IDAT and IEND. Each chunk's CRC is `crc32` over its type and data.

`ico()` in the same file then packs the 16, 32 and 48px PNGs: a 6-byte header (type 1, image count), a 16-byte entry per image (width, height, 1 plane, 32 bits per pixel, byte length, offset), then the PNG bytes.

```ts
writeFileSync(
  join(APP, "app/favicon.ico"),
  ico([16, 32, 48].map((size) => ({ size, png: withAlpha(icon(size)) }))),
);
```

After the change `file app/favicon.ico` reports `8-bit/color RGBA`, the build passes, and `next start` serves `/favicon.ico` as `200 image/x-icon`.

## Why This Works

Next's metadata-file handling decodes `favicon.ico` while it builds, and that decoder accepts only RGBA PNGs inside an `.ico`. It doesn't decode `apple-icon.png` the same way, which is why the RGB version of that one passes. Adding an opaque alpha channel changes no pixel, only the encoding.

The app needs a real `app/favicon.ico` because under Cache Components a top-level dynamic segment, here `app/[topic]`, otherwise catches the browser's automatic `/favicon.ico` request and renders the not-found page on request (`docs/solutions/developer-experience/ensure-static-covers-only-the-params-a-route-lists.md`). A Next `icon.png` in `app/` alone gives the page a `<link rel="icon">` but leaves that path unclaimed.

## Prevention

- Generating a favicon from screenshots: write RGBA PNGs into the `.ico`, and run `bun run build --filter=<app>` before committing it. `bun check` and `bun ts` don't decode images, and CI doesn't build.
- An app with a top-level dynamic segment ships `app/favicon.ico`, as `hector-portfolio` and `personal-finance` do.

## Related Issues

- `docs/solutions/developer-experience/ensure-static-covers-only-the-params-a-route-lists.md`: why the favicon request reached `[topic]`.
- `docs/solutions/developer-experience/next-og-images-ship-as-files-made-once.md`: why this app's images are files rendered once with headless Chrome rather than `next/og` routes.
