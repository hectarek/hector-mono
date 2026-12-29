import type { LabEvent } from "./events";
import type { Lab, StepResult } from "./lab";
import type { Flow, Lesson, Step } from "./lesson";
import { lessons } from "./lessons/all";
import { partyAt } from "./origins";
import { readDefinition } from "./source";
import { send } from "./world";

// What the lesson page calls. It isn't part of the example.

export type StepView = Omit<Step, "run" | "code"> & {
  code?: { file: string; name: string; text: string };
};
export type FlowView = Omit<Flow, "prepare" | "steps"> & { steps: StepView[] };
export type LessonView = Omit<Lesson, "holdings" | "flows"> & {
  flows: FlowView[];
};
export type StartedRun = StepResult & { runId: number };
export type OwnRequest = {
  method: string;
  url: string;
  headers: string;
  body: string;
};

export async function answerLessonPage(
  lab: Lab,
  request: Request,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/lab/lessons") {
    return Response.json(await Promise.all(lessons.map(viewLesson)));
  }
  if (pathname === "/lab/start") {
    const { lessonId, flowId }: { lessonId: string; flowId: string } =
      await request.json();
    return Response.json(await lab.start(lessonId, flowId));
  }
  if (pathname === "/lab/step") {
    const { runId, index }: { runId: number; index: number } =
      await request.json();
    const result = await lab.runStep(runId, index);
    return result
      ? Response.json(result)
      : Response.json({ error: "Start the flow again" }, { status: 409 });
  }
  if (pathname === "/lab/send") return sendOwnRequest(lab, request);
  return new Response("Not found", { status: 404 });
}

export async function viewLesson({
  holdings: _,
  ...lesson
}: Lesson): Promise<LessonView> {
  return {
    ...lesson,
    flows: await Promise.all(
      lesson.flows.map(async (flow) => ({
        ...flow,
        steps: await Promise.all(
          flow.steps.map(async ({ code, ...step }) => ({
            ...step,
            code: code && {
              ...code,
              text: await readDefinition(code.file, code.name),
            },
          })),
        ),
      })),
    ),
  };
}

// A request you typed yourself, to one of the demo servers and nowhere else.
async function sendOwnRequest(lab: Lab, request: Request): Promise<Response> {
  const own: OwnRequest = await request.json();
  const events: LabEvent[] = [];
  lab.world.events = events;
  try {
    const headers = new Headers(
      own.headers
        .split("\n")
        .filter((line) => line.includes(":"))
        .map((line): [string, string] => {
          const split = line.indexOf(":");
          return [line.slice(0, split).trim(), line.slice(split + 1).trim()];
        }),
    );
    await send(
      lab.world,
      "Attacker",
      partyAt(own.url),
      new Request(own.url, {
        method: own.method,
        headers,
        body: own.method === "GET" ? undefined : own.body,
      }),
    );
    return Response.json(events);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't send it";
    return Response.json({ error: message }, { status: 400 });
  }
}
