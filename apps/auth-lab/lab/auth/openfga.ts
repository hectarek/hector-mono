import type { Party } from "../events";
import { origins } from "../origins";
import { check, send, type World } from "../world";
import { modelJson } from "./notebook-model";
import { type Question, type Tuple, writeTuple } from "./relationships";

// Talking to a real OpenFGA server over its HTTP API. Apps usually go through
// its SDK, which sends these same requests.

export async function openFgaIsRunning(world: World): Promise<boolean> {
  try {
    const response = await world.network(
      new Request(`${origins.openfga}/healthz`),
    );
    return response.ok;
  } catch {
    return false;
  }
}

function post(world: World, by: Party, path: string, body: unknown) {
  return send(
    world,
    by,
    "OpenFGA",
    new Request(`${origins.openfga}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

// A store holds one app's rules and facts. Every flow gets a fresh one.
export async function createStore(world: World): Promise<void> {
  const store = await post(world, "Fieldnotes", "/stores", {
    name: "fieldnotes",
  });
  const { id: storeId }: { id: string } = await store.json();
  const model = await post(
    world,
    "Fieldnotes",
    `/stores/${storeId}/authorization-models`,
    modelJson,
  );
  const {
    authorization_model_id: modelId,
  }: { authorization_model_id: string } = await model.json();
  world.openfga = { storeId, modelId };
}

export async function changeTuples(
  world: World,
  change: { write?: Tuple[]; remove?: Tuple[] },
): Promise<void> {
  const { storeId, modelId } = storeOf(world);
  const response = await post(world, "Fieldnotes", `/stores/${storeId}/write`, {
    ...(change.write && { writes: { tuple_keys: change.write } }),
    ...(change.remove && { deletes: { tuple_keys: change.remove } }),
    authorization_model_id: modelId,
  });
  if (!response.ok) throw new Error(`OpenFGA answered ${response.status}`);
}

// MINIMIZE_LATENCY is the default and may answer from a cache.
// HIGHER_CONSISTENCY skips the cache and reads the database.
export async function askOpenFga(
  world: World,
  by: Party,
  question: Question,
  consistency: "MINIMIZE_LATENCY" | "HIGHER_CONSISTENCY" = "HIGHER_CONSISTENCY",
): Promise<boolean> {
  const { storeId, modelId } = storeOf(world);
  const response = await post(world, by, `/stores/${storeId}/check`, {
    tuple_key: question,
    // Pin the model. Without this a check uses the newest one, and publishing
    // a change to the rules would take effect before the app expects it.
    authorization_model_id: modelId,
    consistency,
  });
  if (!response.ok) throw new Error(`OpenFGA answered ${response.status}`);
  const { allowed = false }: { allowed?: boolean } = await response.json();
  return check(
    world,
    by,
    allowed,
    `Does OpenFGA say ${question.user} ${question.relation} ${question.object}?`,
  );
}

function storeOf(world: World) {
  if (!world.openfga) throw new Error("No OpenFGA store in this flow");
  return world.openfga;
}

// The question every list page asks: which of these may this person see?
export async function listFromOpenFga(
  world: World,
  by: Party,
  { user, relation, type }: { user: string; relation: string; type: string },
): Promise<string[]> {
  const { storeId, modelId } = storeOf(world);
  const response = await post(world, by, `/stores/${storeId}/list-objects`, {
    user,
    relation,
    type,
    authorization_model_id: modelId,
    consistency: "HIGHER_CONSISTENCY",
  });
  const { objects }: { objects: string[] } = await response.json();
  return objects;
}

// Changes the facts wherever this flow keeps them: always in the app's memory,
// and on the server too when there is one.
export async function changeFacts(
  world: World,
  change: { write?: Tuple[]; remove?: Tuple[] },
): Promise<void> {
  const removed = new Set(change.remove?.map(writeTuple));
  world.tuples = [
    ...world.tuples.filter((tuple) => !removed.has(writeTuple(tuple))),
    ...(change.write ?? []),
  ];
  if (world.openfga) await changeTuples(world, change);
}
