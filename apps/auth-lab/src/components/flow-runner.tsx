import { Alert, AlertDescription, AlertTitle } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { useEffect, useState } from "react";
import type { FlowView, StartedRun, StepView } from "../../lab/api";
import type { Holding, LabEvent } from "../../lab/events";
import type { StepResult } from "../../lab/lab";
import { callLab } from "../call-lab";
import { Disclosure } from "./disclosure";
import { EventList } from "./event-list";
import { HoldingsPanel } from "./holdings-panel";
import { OwnRequestForm } from "./own-request-form";
import { Prose } from "./prose";

type FlowRunnerProps = {
  lessonId: string;
  flow: FlowView;
  onDone: () => void;
};

type Run = {
  id: number;
  // What each finished step did.
  steps: LabEvent[][];
  holdings: Holding[];
  holdingsBefore: Holding[];
};

export function FlowRunner({ lessonId, flow, onDone }: FlowRunnerProps) {
  const [run, setRun] = useState<Run | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Goes up when you start again, which runs the effect below once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let replaced = false;
    const start = async () => {
      const started = await callLab<StartedRun>("/lab/start", {
        lessonId,
        flowId: flow.id,
        attempt,
      });
      if (replaced) return;
      setRun({
        id: started.runId,
        steps: [],
        holdings: started.holdings,
        holdingsBefore: started.holdings,
      });
    };
    start().catch(() =>
      setProblem("The demo servers aren't answering. Is the app running?"),
    );
    return () => {
      replaced = true;
    };
  }, [lessonId, flow.id, attempt]);

  const startAgain = () => {
    setGuess(null);
    setProblem(null);
    setAttempt(attempt + 1);
  };

  if (!run) return problem && <p>{problem}</p>;
  const position = run.steps.length;
  const nextStep = flow.steps[position];
  const waitingForGuess = flow.question !== undefined && guess === null;

  const runNextStep = async () => {
    setBusy(true);
    try {
      const result = await callLab<StepResult>("/lab/step", {
        runId: run.id,
        index: position,
      });
      setRun({
        ...run,
        steps: [...run.steps, result.events],
        holdings: result.holdings,
        holdingsBefore: run.holdings,
      });
      if (position + 1 === flow.steps.length) onDone();
    } catch {
      setProblem("Another flow has started since. Start this one again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
        <p>
          <Prose text={flow.intro} />
        </p>
        {flow.question && (
          <fieldset className="flex flex-col gap-2">
            <legend className="pb-2 font-medium">
              Before you run it: <Prose text={flow.question.ask} />
            </legend>
            {flow.question.options.map((option, index) => (
              <Button
                key={option}
                variant={guess === index ? "secondary" : "outline"}
                className="h-auto justify-start text-left whitespace-normal"
                aria-pressed={guess === index}
                disabled={guess !== null && guess !== index}
                onClick={() => setGuess(index)}
              >
                <span className="py-2">
                  <Prose text={option} />
                </span>
              </Button>
            ))}
          </fieldset>
        )}
        <ol className="flex flex-col gap-8">
          {flow.steps.slice(0, position).map((step, index) => (
            <li key={step.title} className="flex flex-col gap-3">
              <h3 className="font-heading font-semibold">
                {index + 1}. <Prose text={step.title} />
              </h3>
              <p>
                <Prose text={step.before} />
              </p>
              <EventList events={run.steps[index] ?? []} />
              <p>
                <Prose text={step.after} />
              </p>
              <StepCode code={step.code} />
            </li>
          ))}
          {nextStep && !waitingForGuess && (
            <li className="flex flex-col items-start gap-3">
              <h3 className="font-heading font-semibold">
                {position + 1}. <Prose text={nextStep.title} />
              </h3>
              <p>
                <Prose text={nextStep.before} />
              </p>
              <Button onClick={runNextStep} disabled={busy}>
                Run step {position + 1} of {flow.steps.length}
              </Button>
            </li>
          )}
        </ol>
        {problem && <p role="alert">{problem}</p>}
        {!nextStep && (
          <>
            <Alert>
              <AlertTitle>
                {flow.question && guess !== null
                  ? guess === flow.question.answer
                    ? "You called it."
                    : "Not what you predicted."
                  : "What to keep"}
              </AlertTitle>
              <AlertDescription>
                {flow.question && guess !== flow.question.answer && (
                  <p>
                    The answer:{" "}
                    <Prose
                      text={flow.question.options[flow.question.answer] ?? ""}
                    />
                  </p>
                )}
                <p>
                  <Prose text={flow.takeaway} />
                </p>
              </AlertDescription>
            </Alert>
            <OwnRequestForm lastEvents={run.steps.flat()} />
          </>
        )}
        <Button variant="outline" className="self-start" onClick={startAgain}>
          Start again
        </Button>
      </div>
      <div className="min-w-0">
        <div className="lg:sticky lg:top-6 lg:max-h-screen lg:overflow-y-auto">
          <HoldingsPanel now={run.holdings} before={run.holdingsBefore} />
        </div>
      </div>
    </div>
  );
}

function StepCode({ code }: { code: StepView["code"] }) {
  if (!code) return null;
  return (
    <Disclosure label={`Read the code: ${code.name}`}>
      <p className="mt-2 font-mono text-xs text-muted-foreground">
        lab/{code.file}
      </p>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">
        {code.text}
      </pre>
    </Disclosure>
  );
}
