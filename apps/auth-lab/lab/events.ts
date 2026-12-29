// What the lesson page can show. Each step of a lesson produces a list of these,
// in the order they happened, so a step reads like a sequence diagram.

export type Party =
  | "Maya's browser"
  | "Leo's browser"
  | "Priya's browser"
  | "Attacker"
  | "Fieldnotes"
  | "Accounts"
  | "Notes API"
  | "Summary service"
  | "OpenFGA";

export type Header = [name: string, value: string];

// The id is the event's place within its step.
export type LabEvent = { id: number } & NewEvent;

export type NewEvent =
  | {
      type: "request";
      from: Party;
      to: Party;
      method: string;
      url: string;
      headers: Header[];
      body: string;
    }
  | {
      type: "response";
      from: Party;
      to: Party;
      status: number;
      headers: Header[];
      body: string;
    }
  // A decision a server made while handling a request, and which way it went.
  | { type: "check"; by: Party; passed: boolean; text: string }
  // Anything else worth seeing that isn't a request: a key made, a value stored.
  | { type: "work"; by: Party; text: string; detail?: string };

// One thing one party has right now: a cookie, a session row, a key.
export type Holding = { party: Party; name: string; value: string };
