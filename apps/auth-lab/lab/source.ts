import { join } from "node:path";

// Finds one function in a file, with the comment above it, so a step can show
// the code that just ran. It relies on the formatter: a definition ends at the
// first line that starts with a closing brace or bracket.
export async function readDefinition(
  file: string,
  name: string,
): Promise<string> {
  const text = await Bun.file(join(import.meta.dir, file)).text();
  const lines = text.split("\n");
  const start = lines.findIndex((line) =>
    new RegExp(`^(export )?(async )?(function|const) ${name}\\b`).test(line),
  );
  if (start === -1) throw new Error(`No ${name} in lab/${file}`);
  let top = start;
  while (lines[top - 1]?.startsWith("//")) top -= 1;
  const length = lines
    .slice(start)
    .findIndex((line) => /^[}\]]/.test(line) && !line.startsWith("}: "));
  return lines.slice(top, start + length + 1).join("\n");
}
