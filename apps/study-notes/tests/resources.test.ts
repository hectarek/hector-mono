import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { courses, materialPath } from "../src/resources";

const publicDir = join(import.meta.dir, "../public");

const htmlFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });

const pages = htmlFiles(publicDir).map((path) => ({
  path: `/${relative(publicDir, path)}`,
  html: readFileSync(path, "utf8"),
}));

const listed = courses.flatMap((course) =>
  course.sections.flatMap((section) =>
    section.materials.map((material) =>
      materialPath(course, section, material),
    ),
  ),
);

describe("the list in src/resources.ts", () => {
  test("every listed guide, quiz or test has its file in public/", () => {
    const missing = listed.filter(
      (path) => !pages.some((p) => p.path === path),
    );
    expect(missing).toEqual([]);
  });

  test("every page in public/ is listed", () => {
    const unlisted = pages
      .map((p) => p.path)
      .filter((path) => !listed.includes(path));
    expect(unlisted).toEqual([]);
  });

  test("sections run in order, and each folder is its own and carries its section's number", () => {
    for (const course of courses) {
      const numbers = course.sections.flatMap((s) => s.number ?? []);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      expect(new Set(numbers).size).toBe(numbers.length);
      const folders = course.sections.flatMap((s) => s.folder ?? []);
      expect(new Set(folders).size).toBe(folders.length);
      for (const { number, folder, materials } of course.sections) {
        if (materials.length > 0) expect(folder).toBeDefined();
        if (number && folder) {
          expect(folder).toStartWith(`${String(number).padStart(2, "0")}-`);
        }
      }
    }
  });
});

describe("the pages are ready to publish", () => {
  test("every link between pages goes to a page and a heading that exist", () => {
    const broken = pages.flatMap(({ path, html }) =>
      [...html.matchAll(/href="(?!https?:)([^"]+)"/g)].flatMap(([, href]) => {
        const url = new URL(href ?? "", `https://site.test${path}`);
        const target = pages.find((p) => p.path === url.pathname);
        const id = url.hash.slice(1);
        const found = target && (!id || target.html.includes(`id="${id}"`));
        return found ? [] : [`${path} -> ${href}`];
      }),
    );
    expect(broken).toEqual([]);
  });

  test("no page links to a claude.ai address or loads files from another site", () => {
    const offenders = pages
      .filter(
        ({ html }) =>
          html.includes("claude.ai/") ||
          /<(link|script|img)[^>]+(href|src)="https?:/i.test(html),
      )
      .map((p) => p.path);
    expect(offenders).toEqual([]);
  });

  test("each quiz or test keeps its score under its own key", () => {
    const keys = pages.flatMap(({ html }) =>
      [...html.matchAll(/KEY\s*=\s*['"]([^'"]+)['"]/g)].map((m) => m[1]),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("vercel.json's security policy allows every inline script, by its hash", () => {
    const config = JSON.parse(
      readFileSync(join(import.meta.dir, "../vercel.json"), "utf8"),
    );
    const policy: string = config.headers[0].headers.find(
      (h: { key: string }) => h.key === "Content-Security-Policy",
    ).value;
    const needed = pages.flatMap(({ html }) =>
      [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        (m) =>
          `'sha256-${createHash("sha256")
            .update(m[1] ?? "")
            .digest("base64")}'`,
      ),
    );
    const missing = needed.filter((hash) => !policy.includes(hash));
    expect(missing).toEqual([]);
  });
});
