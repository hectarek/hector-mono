import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { useState } from "react";
import type { LessonView } from "../../lab/api";
import { FlowRunner } from "./flow-runner";
import { Prose } from "./prose";

type LessonPageProps = {
  lesson: LessonView;
  number: number;
  next: LessonView | undefined;
  isDone: (flowId: string) => boolean;
  onDone: (flowId: string) => void;
};

export function LessonPage({
  lesson,
  number,
  next,
  isDone,
  onDone,
}: LessonPageProps) {
  const [flowId, setFlowId] = useState(lesson.flows[0]?.id);
  const flow = lesson.flows.find(({ id }) => id === flowId);

  return (
    <article className="flex flex-col gap-10">
      <header className="flex max-w-3xl flex-col gap-3">
        <p className="text-sm text-muted-foreground">Lesson {number}</p>
        <h1 className="font-heading text-3xl font-semibold">{lesson.title}</h1>
        {lesson.problem.map((paragraph) => (
          <p key={paragraph}>
            <Prose text={paragraph} />
          </p>
        ))}
      </header>

      <section className="max-w-3xl">
        <h2 className="font-heading text-xl font-semibold">Words you need</h2>
        <dl className="mt-3 flex flex-col gap-3">
          {lesson.terms.map(({ term, meaning }) => (
            <div key={term}>
              <dt className="font-medium">
                <Prose text={term} />
              </dt>
              <dd className="text-muted-foreground">
                <Prose text={meaning} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-xl font-semibold">
          Run it, then break it
        </h2>
        <div className="flex flex-wrap gap-2">
          {lesson.flows.map(({ id, title, question }) => (
            <Button
              key={id}
              variant={id === flowId ? "default" : "outline"}
              aria-pressed={id === flowId}
              onClick={() => setFlowId(id)}
            >
              {question ? `Break: ${title}` : title}
              {isDone(id) && <Badge variant="secondary">Done</Badge>}
            </Button>
          ))}
        </div>
        {flow && (
          <FlowRunner
            key={flow.id}
            lessonId={lesson.id}
            flow={flow}
            onDone={() => onDone(flow.id)}
          />
        )}
      </section>

      {lesson.inYourBrowser && (
        <section className="flex max-w-3xl flex-col items-start gap-3">
          <h2 className="font-heading text-xl font-semibold">
            Now in your own browser
          </h2>
          <p>
            <Prose text={lesson.inYourBrowser.intro} />
          </p>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            {lesson.inYourBrowser.steps.map((step) => (
              <li key={step}>
                <Prose text={step} />
              </li>
            ))}
          </ol>
          <Button
            nativeButton={false}
            render={
              <a
                href={lesson.inYourBrowser.url}
                target="_blank"
                rel="noreferrer"
              >
                Open Fieldnotes
              </a>
            }
          />
        </section>
      )}

      {lesson.compare.map(({ title, columns, rows }) => (
        <section key={title} className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-semibold">{title}</h2>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column}>{column}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row[0]}>
                  {row.map((cell) => (
                    <TableCell
                      key={cell}
                      className="align-top whitespace-normal"
                    >
                      <Prose text={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ))}

      <section className="max-w-3xl">
        <h2 className="font-heading text-xl font-semibold">
          What production does differently
        </h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
          {lesson.production.map((item) => (
            <li key={item}>
              <Prose text={item} />
            </li>
          ))}
        </ul>
      </section>

      <section className="max-w-3xl">
        <h2 className="font-heading text-xl font-semibold">Sources</h2>
        <ul className="mt-3 flex flex-col gap-1">
          {lesson.sources.map(({ label, url, about }) => (
            <li key={label}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {label}
              </a>
              : <Prose text={about} />
            </li>
          ))}
        </ul>
      </section>

      {next && (
        <Button
          className="self-start"
          nativeButton={false}
          render={<a href={`#${next.id}`}>Next: {next.title}</a>}
        />
      )}
    </article>
  );
}
