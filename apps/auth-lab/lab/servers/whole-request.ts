import { tuplesFor } from "../auth/notebook-model";
import { changeTuples, createStore, openFgaIsRunning } from "../auth/openfga";
import { origins } from "../origins";
import { createNotebooks, giveAccountsAKey, type World } from "../world";
import { discoverAccounts } from "./fieldnotes-client";

// Permissions come from relationships: a real OpenFGA server if there is one,
// and otherwise the small checker, from the same model and tuples.
async function setUpRelationships(world: World): Promise<void> {
  world.tuples = tuplesFor(world.notebooks);
  if (await openFgaIsRunning(world)) {
    await createStore(world);
    await changeTuples(world, { write: world.tuples });
    world.settings.permissionsFrom = "openfga";
  } else {
    world.settings.permissionsFrom = "relationships";
  }
}

// Lesson 11: every earlier lesson switched on at once.
export async function setUpWholeRequest(world: World): Promise<void> {
  world.notebooks = createNotebooks();
  world.sessions.clear();
  world.members = [];
  world.accountsSessions.clear();
  world.consents.clear();
  world.settings.singleSignOn = true;
  world.sessionSettings = { sameSite: "Lax", checkOrigin: true };
  world.mistakes.clear();
  await giveAccountsAKey(world);
  world.cachedKeys = {};
  world.settings.scope = "openid profile offline_access notes:read";
  world.settings.resource = origins.summary;
  await setUpRelationships(world);
  await discoverAccounts(world);
}
