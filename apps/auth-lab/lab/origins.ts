import type { Party } from "./events";

// Each server gets its own port, and so its own origin (scheme + host + port).
//
// Cookies follow the host and ignore the port (RFC 6265 §8.5), so a cookie set
// by localhost:4101 also goes to localhost:4102. In production these would be
// different hosts, such as accounts.example.com and notes.example.com.
export const origins = {
  fieldnotes: "http://localhost:4101",
  accounts: "http://localhost:4102",
  notesApi: "http://localhost:4103",
  summary: "http://localhost:4104",
  // 127.0.0.1 is the same computer as localhost, but a browser sees another
  // site. That makes it a real cross-site attacker with nothing to set up.
  attacker: "http://127.0.0.1:4105",
  // A real OpenFGA server, if it's installed. Lesson 10 uses it.
  openfga: "http://127.0.0.1:4106",
} as const;

export function partyAt(url: string): Party {
  const { origin } = new URL(url);
  if (origin === origins.fieldnotes) return "Fieldnotes";
  if (origin === origins.accounts) return "Accounts";
  if (origin === origins.notesApi) return "Notes API";
  if (origin === origins.summary) return "Summary service";
  if (origin === origins.attacker) return "Attacker";
  if (origin === origins.openfga) return "OpenFGA";
  throw new Error(`No demo server at ${origin}`);
}
