import { Button } from "@repo/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Textarea } from "@repo/ui/components/textarea";
import { type FormEvent, useState } from "react";
import type { OwnRequest } from "../../lab/api";
import type { LabEvent } from "../../lab/events";
import { callLab } from "../call-lab";
import { Disclosure } from "./disclosure";
import { EventList } from "./event-list";

// Starts from the last request a person sent, so there's something to change.
function lastRequest(events: LabEvent[]): OwnRequest {
  const last = events
    .filter(
      (event) =>
        event.type === "request" && /browser$|Attacker/.test(event.from),
    )
    .at(-1);
  if (last?.type !== "request") {
    return {
      method: "GET",
      url: "http://localhost:4101/notebooks/tide-pools/notes",
      headers: "",
      body: "",
    };
  }
  return {
    method: last.method,
    url: last.url,
    headers: last.headers.map((header) => header.join(": ")).join("\n"),
    body: last.body,
  };
}

export function OwnRequestForm({ lastEvents }: { lastEvents: LabEvent[] }) {
  const [initial] = useState(() => lastRequest(lastEvents));
  const [events, setEvents] = useState<LabEvent[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setProblem(null);
    try {
      setEvents(
        await callLab<LabEvent[]>("/lab/send", {
          method: text("method").toUpperCase(),
          url: text("url"),
          headers: text("headers"),
          body: text("body"),
        }),
      );
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't send it");
    }
  };

  return (
    <Disclosure label="Send a request of your own">
      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm">
          This is the last request. Change anything and send it to the same
          servers, which are as the flow left them.
        </p>
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="own-method">Method</FieldLabel>
              <Input
                id="own-method"
                name="method"
                defaultValue={initial.method}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="own-url">Address</FieldLabel>
              <Input id="own-url" name="url" defaultValue={initial.url} />
            </Field>
            <Field>
              <FieldLabel htmlFor="own-headers">Headers, one a line</FieldLabel>
              <Textarea
                id="own-headers"
                name="headers"
                defaultValue={initial.headers}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="own-body">Body</FieldLabel>
              <Textarea id="own-body" name="body" defaultValue={initial.body} />
            </Field>
            <Button type="submit" className="self-start">
              Send
            </Button>
          </FieldGroup>
        </form>
        {problem && <p role="alert">{problem}</p>}
        <EventList events={events} />
      </div>
    </Disclosure>
  );
}
