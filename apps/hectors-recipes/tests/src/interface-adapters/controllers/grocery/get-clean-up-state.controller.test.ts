import { describe } from "bun:test";
import { getCleanUpStateController } from "@/src/interface-adapters/controllers/grocery/get-clean-up-state.controller";
import { OWNER } from "@/tests/_support/app";
import { controllerBasics, ID } from "@/tests/_support/controller";

describe("getCleanUpStateController", () => {
  controllerBasics({
    make: (useCase, logger) => getCleanUpStateController(useCase, logger),
    valid: { spaceId: ID },
    calledWith: [ID, OWNER],
    invalid: {
      "a plan id that isn't one": { spaceId: "groceries" },
      "no plan": {},
    },
  });
});
