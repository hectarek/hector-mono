import { describe } from "bun:test";
import { cleanUpGroceryListController } from "@/src/interface-adapters/controllers/grocery/clean-up-grocery-list.controller";
import { OWNER } from "@/tests/_support/app";
import { controllerBasics, ID } from "@/tests/_support/controller";

describe("cleanUpGroceryListController", () => {
  controllerBasics({
    make: (useCase, logger) => cleanUpGroceryListController(useCase, logger),
    valid: { spaceId: ID },
    calledWith: [ID, OWNER],
    invalid: {
      "a plan id that isn't one": { spaceId: "groceries" },
      "no plan": {},
    },
  });
});
