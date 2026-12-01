import { describe } from "bun:test";
import { undoCleanUpController } from "@/src/interface-adapters/controllers/grocery/undo-clean-up.controller";
import { OWNER } from "@/tests/_support/app";
import { controllerBasics, ID } from "@/tests/_support/controller";

describe("undoCleanUpController", () => {
  controllerBasics({
    make: (useCase, logger) => undoCleanUpController(useCase, logger),
    valid: { spaceId: ID },
    calledWith: [ID, OWNER],
    invalid: {
      "a plan id that isn't one": { spaceId: "groceries" },
      "no plan": {},
    },
  });
});
