import { Disclosure } from "./disclosure";

const jwt = /eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*/g;

function readPart(part: string): string {
  const base64 = part.replaceAll("-", "+").replaceAll("_", "/");
  const parsed: unknown = JSON.parse(atob(base64));
  return JSON.stringify(parsed, null, 2);
}

// Finds any JWT in a piece of text and shows what's inside. It takes no key,
// which is the point: reading a token isn't checking it.
export function DecodedTokens({ text }: { text: string }) {
  return [...new Set(text.match(jwt) ?? [])].map((token) => {
    const [header = "", claims = "", signature = ""] = token.split(".");
    return (
      <Disclosure key={token} label="Decoded token">
        <dl className="mt-2 grid gap-2 font-mono text-xs">
          <dt className="text-muted-foreground">Header</dt>
          <dd className="whitespace-pre-wrap break-all">{readPart(header)}</dd>
          <dt className="text-muted-foreground">Claims</dt>
          <dd className="whitespace-pre-wrap break-all">{readPart(claims)}</dd>
          <dt className="text-muted-foreground">Signature</dt>
          <dd className="break-all">{signature || "(empty)"}</dd>
        </dl>
      </Disclosure>
    );
  });
}
