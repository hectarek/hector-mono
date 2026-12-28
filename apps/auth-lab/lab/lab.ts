import type { Holding, LabEvent } from "./events";
import type { Flow, Lesson } from "./lesson";
import { lessons } from "./lessons/all";
import { createWorld, type World } from "./world";

// Runs one flow at a time. Starting a flow makes a new world, and each step
// changes it a little.

export type StepResult = { events: LabEvent[]; holdings: Holding[] };

export type Lab = {
  world: World;
  start: (
    lessonId: string,
    flowId: string,
  ) => Promise<StepResult & { runId: number }>;
  runStep: (runId: number, index: number) => Promise<StepResult | null>;
};

export async function createLab(network: World["network"]): Promise<Lab> {
  let current: { lesson: Lesson; flow: Flow; nextStep: number } | null = null;
  let runs = 0;
  // Starts wait for each other, since they all replace the same world.
  let lastStart: Promise<unknown> = Promise.resolve();

  const lab: Lab = {
    world: await createWorld(network),
    start(lessonId, flowId) {
      const begin = () => startFlow(lessonId, flowId);
      const started = lastStart.then(begin, begin);
      lastStart = started;
      return started;
    },
    // null when the page is behind, such as after a flow started in another tab.
    async runStep(runId, index) {
      const step = current?.flow.steps[index];
      if (!current || !step || runId !== runs || index !== current.nextStep) {
        return null;
      }
      current.nextStep += 1;
      lab.world.events = [];
      await step.run(lab.world);
      return {
        events: lab.world.events,
        holdings: current.lesson.holdings(lab.world),
      };
    },
  };
  async function startFlow(
    lessonId: string,
    flowId: string,
  ): Promise<StepResult & { runId: number }> {
    const lesson = lessons.find(({ id }) => id === lessonId);
    const flow = lesson?.flows.find(({ id }) => id === flowId);
    if (!lesson || !flow) throw new Error(`No flow ${lessonId}/${flowId}`);
    runs += 1;
    lab.world = await createWorld(network);
    await flow.prepare?.(lab.world);
    lab.world.events = [];
    current = { lesson, flow, nextStep: 0 };
    return { events: [], holdings: lesson.holdings(lab.world), runId: runs };
  }

  return lab;
}
