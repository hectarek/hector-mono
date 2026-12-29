import type { LabEvent } from "../lab/events";
import { createLab, type Lab } from "../lab/lab";
import { lessons } from "../lab/lessons/all";
import { servers } from "../lab/servers/all";
import { createWorld, type World } from "../lab/world";

// Calls the servers directly, with no ports, through the same code the app uses.
export async function createTestWorld(): Promise<World> {
  const world: World = await createWorld((request) => answer(world, request));
  return world;
}

async function answer(world: World, request: Request): Promise<Response> {
  const server = servers[new URL(request.url).origin];
  if (!server) throw new Error(`No server for ${request.url}`);
  return server(world, request);
}

export async function createTestLab(): Promise<Lab> {
  const lab: Lab = await createLab((request) => answer(lab.world, request));
  return lab;
}

type RanStep = {
  events: LabEvent[];
  // Status of each answer a person or attacker got.
  statuses: number[];
  // The questions a server answered with a no.
  refusals: string[];
};

// Runs a whole flow the way the page does, and reports each step.
export async function runFlow(
  lab: Lab,
  lessonId: string,
  flowId: string,
): Promise<RanStep[]> {
  const flow = lessons
    .find(({ id }) => id === lessonId)
    ?.flows.find(({ id }) => id === flowId);
  if (!flow) throw new Error(`No flow ${lessonId}/${flowId}`);
  const { runId } = await lab.start(lessonId, flowId);
  const ran: RanStep[] = [];
  for (const index of flow.steps.keys()) {
    const result = await lab.runStep(runId, index);
    if (!result) throw new Error(`Step ${index} didn't run`);
    const { events } = result;
    ran.push({
      events,
      statuses: events.flatMap((event) =>
        event.type === "response" && /browser$|Attacker/.test(event.to)
          ? [event.status]
          : [],
      ),
      refusals: events.flatMap((event) =>
        event.type === "check" && !event.passed ? [event.text] : [],
      ),
    });
  }
  return ran;
}
