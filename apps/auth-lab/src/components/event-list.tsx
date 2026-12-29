import { Badge } from "@repo/ui/components/badge";
import type { Header, LabEvent } from "../../lab/events";
import { DecodedTokens } from "./token-view";

// One step, from top to bottom in the order things happened.
export function EventList({ events }: { events: LabEvent[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {events.map((event) => (
        <li key={event.id}>
          <Event event={event} />
        </li>
      ))}
    </ol>
  );
}

function Event({ event }: { event: LabEvent }) {
  switch (event.type) {
    case "check":
      return (
        <p className="flex items-start gap-2 pl-4 text-sm">
          <Badge variant={event.passed ? "secondary" : "destructive"}>
            {event.passed ? "Yes" : "No"}
          </Badge>
          <span className="min-w-0 break-words">
            <span className="text-muted-foreground">{event.by}:</span>{" "}
            {event.text}
          </span>
        </p>
      );
    case "work":
      return (
        <div className="rounded-lg border border-dashed p-3 text-sm">
          <p>
            <strong className="font-medium">{event.by}:</strong> {event.text}
          </p>
          {event.detail && (
            <>
              <pre className="mt-2 font-mono text-xs whitespace-pre-wrap break-all">
                {event.detail}
              </pre>
              <DecodedTokens text={event.detail} />
            </>
          )}
        </div>
      );
    case "request":
      return (
        <Message
          label={`${event.from} → ${event.to}`}
          firstLine={`${event.method} ${event.url}`}
          headers={event.headers}
          body={event.body}
        />
      );
    case "response":
      return (
        <Message
          label={`${event.from} → ${event.to}`}
          status={event.status}
          headers={event.headers}
          body={event.body}
        />
      );
  }
}

type MessageProps = {
  label: string;
  firstLine?: string;
  status?: number;
  headers: Header[];
  body: string;
};

function Message({ label, firstLine, status, headers, body }: MessageProps) {
  const text = [...headers.map(([, value]) => value), body].join("\n");
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {label}
        {status && (
          <Badge variant={status < 400 ? "secondary" : "destructive"}>
            {status}
          </Badge>
        )}
      </p>
      <div className="mt-1 font-mono text-xs break-all">
        {firstLine && <p className="font-semibold">{firstLine}</p>}
        <Parameters pairs={queryOf(firstLine)} />
        {headers.map(([name, value]) => (
          <p key={`${name}: ${value}`}>
            <span className="text-muted-foreground">{name}:</span> {value}
          </p>
        ))}
        <Body body={body} headers={headers} />
      </div>
      <DecodedTokens text={text} />
    </div>
  );
}

// Percent-encoded addresses and forms are hard to read, so each parameter gets
// its own line, decoded.
function Parameters({ pairs }: { pairs: Header[] }) {
  return (
    <ul className="pl-3">
      {pairs.map(([name, value]) => (
        <li key={`${name}=${value}`}>
          <span className="text-muted-foreground">{name} =</span> {value}
        </li>
      ))}
    </ul>
  );
}

function queryOf(firstLine = ""): Header[] {
  const [, query = ""] = firstLine.split("?", 2);
  return [...new URLSearchParams(query)];
}

function Body({ body, headers }: { body: string; headers: Header[] }) {
  if (!body) return null;
  const isForm = headers.some(([, value]) =>
    value.startsWith("application/x-www-form-urlencoded"),
  );
  return (
    <div className="mt-2">
      {isForm ? (
        <Parameters pairs={[...new URLSearchParams(body)]} />
      ) : (
        <pre className="whitespace-pre-wrap">{prettyBody(body)}</pre>
      )}
    </div>
  );
}

function prettyBody(body: string): string {
  if (!body.startsWith("{")) return body;
  const parsed: unknown = JSON.parse(body);
  return JSON.stringify(parsed, null, 2);
}
