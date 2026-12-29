import { origins } from "../origins";
import type { World } from "../world";
import { accounts } from "./accounts";
import { fieldnotes } from "./fieldnotes";
import { notesApi } from "./notes-api";
import { attackerSite } from "./pages";
import { summaryService } from "./summary-service";

type Server = (world: World, request: Request) => Response | Promise<Response>;

// Which code answers at which origin. The app opens a port for each, and the
// tests call them directly.
export const servers: Record<string, Server> = {
  [origins.fieldnotes]: fieldnotes,
  [origins.accounts]: accounts,
  [origins.notesApi]: notesApi,
  [origins.summary]: summaryService,
  [origins.attacker]: attackerSite,
};
