import { createModule } from "@evyweb/ioctopus";
import { DI_SYMBOLS } from "@/di/types";
import { addGroceryItemUseCase } from "@/src/application/use-cases/grocery/add-grocery-item.use-case";
import { addPlanToListUseCase } from "@/src/application/use-cases/grocery/add-plan-to-list.use-case";
import { addRecipesToListUseCase } from "@/src/application/use-cases/grocery/add-recipes-to-list.use-case";
import { cleanUpGroceryListUseCase } from "@/src/application/use-cases/grocery/clean-up-grocery-list.use-case";
import { clearCheckedItemsUseCase } from "@/src/application/use-cases/grocery/clear-checked-items.use-case";
import { clearGroceryListUseCase } from "@/src/application/use-cases/grocery/clear-grocery-list.use-case";
import { getCleanUpStateUseCase } from "@/src/application/use-cases/grocery/get-clean-up-state.use-case";
import { getGroceryListUseCase } from "@/src/application/use-cases/grocery/get-grocery-list.use-case";
import { listMealsToAddUseCase } from "@/src/application/use-cases/grocery/list-meals-to-add.use-case";
import { removeGroceryItemUseCase } from "@/src/application/use-cases/grocery/remove-grocery-item.use-case";
import { setGroceryItemCheckedUseCase } from "@/src/application/use-cases/grocery/set-grocery-item-checked.use-case";
import { undoCleanUpUseCase } from "@/src/application/use-cases/grocery/undo-clean-up.use-case";
import { updateGroceryItemUseCase } from "@/src/application/use-cases/grocery/update-grocery-item.use-case";
import { GroceryCleanupsRepository } from "@/src/infrastructure/repositories/grocery-cleanups.repository";
import { MockGroceryCleanupsRepository } from "@/src/infrastructure/repositories/grocery-cleanups.repository.mock";
import { GroceryItemsRepository } from "@/src/infrastructure/repositories/grocery-items.repository";
import { MockGroceryItemsRepository } from "@/src/infrastructure/repositories/grocery-items.repository.mock";
import { AiGatewayGroceryCleanerService } from "@/src/infrastructure/services/ai-gateway-grocery-cleaner.service";
import { MockGroceryCleanerService } from "@/src/infrastructure/services/mock-grocery-cleaner.service";
import { addGroceryItemController } from "@/src/interface-adapters/controllers/grocery/add-grocery-item.controller";
import { addPlanToListController } from "@/src/interface-adapters/controllers/grocery/add-plan-to-list.controller";
import { addRecipesToListController } from "@/src/interface-adapters/controllers/grocery/add-recipes-to-list.controller";
import { cleanUpGroceryListController } from "@/src/interface-adapters/controllers/grocery/clean-up-grocery-list.controller";
import { clearCheckedItemsController } from "@/src/interface-adapters/controllers/grocery/clear-checked-items.controller";
import { clearGroceryListController } from "@/src/interface-adapters/controllers/grocery/clear-grocery-list.controller";
import { getCleanUpStateController } from "@/src/interface-adapters/controllers/grocery/get-clean-up-state.controller";
import { getGroceryListController } from "@/src/interface-adapters/controllers/grocery/get-grocery-list.controller";
import { listMealsToAddController } from "@/src/interface-adapters/controllers/grocery/list-meals-to-add.controller";
import { removeGroceryItemController } from "@/src/interface-adapters/controllers/grocery/remove-grocery-item.controller";
import { setGroceryItemCheckedController } from "@/src/interface-adapters/controllers/grocery/set-grocery-item-checked.controller";
import { undoCleanUpController } from "@/src/interface-adapters/controllers/grocery/undo-clean-up.controller";
import { updateGroceryItemController } from "@/src/interface-adapters/controllers/grocery/update-grocery-item.controller";

export function createGroceryModule() {
  const groceryModule = createModule();

  if (process.env.NODE_ENV === "test") {
    groceryModule
      .bind(DI_SYMBOLS.IGroceryItemsRepository)
      .toClass(MockGroceryItemsRepository);
    groceryModule
      .bind(DI_SYMBOLS.IGroceryCleanupsRepository)
      .toClass(MockGroceryCleanupsRepository);
    groceryModule
      .bind(DI_SYMBOLS.IGroceryCleanerService)
      .toClass(MockGroceryCleanerService);
  } else {
    groceryModule
      .bind(DI_SYMBOLS.IGroceryItemsRepository)
      .toClass(GroceryItemsRepository, [DI_SYMBOLS.ILoggerService]);
    groceryModule
      .bind(DI_SYMBOLS.IGroceryCleanupsRepository)
      .toClass(GroceryCleanupsRepository, [DI_SYMBOLS.ILoggerService]);
    groceryModule
      .bind(DI_SYMBOLS.IGroceryCleanerService)
      .toClass(AiGatewayGroceryCleanerService, [DI_SYMBOLS.ILoggerService]);
  }

  // Clean up and its Undo (docs/ux-plan.md D107).
  groceryModule
    .bind(DI_SYMBOLS.ICleanUpGroceryListUseCase)
    .toHigherOrderFunction(cleanUpGroceryListUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IRecipesRepository,
      DI_SYMBOLS.IGroceryCleanupsRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.IGroceryCleanerService,
      DI_SYMBOLS.ITransactionManagerService,
      DI_SYMBOLS.IRealtimeService,
      DI_SYMBOLS.ILoggerService,
    ]);
  groceryModule
    .bind(DI_SYMBOLS.IUndoCleanUpUseCase)
    .toHigherOrderFunction(undoCleanUpUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IGroceryCleanupsRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.ITransactionManagerService,
      DI_SYMBOLS.IRealtimeService,
      DI_SYMBOLS.ILoggerService,
    ]);
  groceryModule
    .bind(DI_SYMBOLS.IGetCleanUpStateUseCase)
    .toHigherOrderFunction(getCleanUpStateUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IGroceryCleanupsRepository,
      DI_SYMBOLS.ISpacesRepository,
    ]);

  const readDeps = [
    DI_SYMBOLS.IGroceryItemsRepository,
    DI_SYMBOLS.ISpacesRepository,
    DI_SYMBOLS.ILoggerService,
  ];
  // Writes also tell the plan's channel that its list changed.
  const writeDeps = [
    DI_SYMBOLS.IGroceryItemsRepository,
    DI_SYMBOLS.ISpacesRepository,
    DI_SYMBOLS.ITransactionManagerService,
    DI_SYMBOLS.IRealtimeService,
    DI_SYMBOLS.ILoggerService,
  ];

  groceryModule
    .bind(DI_SYMBOLS.IGetGroceryListUseCase)
    .toHigherOrderFunction(getGroceryListUseCase, readDeps);
  groceryModule
    .bind(DI_SYMBOLS.IAddGroceryItemUseCase)
    .toHigherOrderFunction(addGroceryItemUseCase, writeDeps);
  groceryModule
    .bind(DI_SYMBOLS.ISetGroceryItemCheckedUseCase)
    .toHigherOrderFunction(setGroceryItemCheckedUseCase, writeDeps);
  groceryModule
    .bind(DI_SYMBOLS.IRemoveGroceryItemUseCase)
    .toHigherOrderFunction(removeGroceryItemUseCase, writeDeps);
  groceryModule
    .bind(DI_SYMBOLS.IUpdateGroceryItemUseCase)
    .toHigherOrderFunction(updateGroceryItemUseCase, writeDeps);
  groceryModule
    .bind(DI_SYMBOLS.IClearCheckedItemsUseCase)
    .toHigherOrderFunction(clearCheckedItemsUseCase, writeDeps);
  groceryModule
    .bind(DI_SYMBOLS.IClearGroceryListUseCase)
    .toHigherOrderFunction(clearGroceryListUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IPlanEntriesRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.ITransactionManagerService,
      DI_SYMBOLS.IRealtimeService,
      DI_SYMBOLS.ILoggerService,
    ]);
  groceryModule
    .bind(DI_SYMBOLS.IAddRecipesToListUseCase)
    .toHigherOrderFunction(addRecipesToListUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IRecipesRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.ITransactionManagerService,
      DI_SYMBOLS.IRealtimeService,
      DI_SYMBOLS.ILoggerService,
    ]);
  groceryModule
    .bind(DI_SYMBOLS.IAddPlanToListUseCase)
    .toHigherOrderFunction(addPlanToListUseCase, [
      DI_SYMBOLS.IGroceryItemsRepository,
      DI_SYMBOLS.IPlanEntriesRepository,
      DI_SYMBOLS.IRecipesRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.ITransactionManagerService,
      DI_SYMBOLS.IRealtimeService,
      DI_SYMBOLS.ILoggerService,
    ]);
  groceryModule
    .bind(DI_SYMBOLS.IListMealsToAddUseCase)
    .toHigherOrderFunction(listMealsToAddUseCase, [
      DI_SYMBOLS.IPlanEntriesRepository,
      DI_SYMBOLS.ISpacesRepository,
      DI_SYMBOLS.ILoggerService,
    ]);

  for (const [controllerSymbol, controller, useCaseSymbol] of [
    [
      DI_SYMBOLS.IGetGroceryListController,
      getGroceryListController,
      DI_SYMBOLS.IGetGroceryListUseCase,
    ],
    [
      DI_SYMBOLS.IAddGroceryItemController,
      addGroceryItemController,
      DI_SYMBOLS.IAddGroceryItemUseCase,
    ],
    [
      DI_SYMBOLS.ISetGroceryItemCheckedController,
      setGroceryItemCheckedController,
      DI_SYMBOLS.ISetGroceryItemCheckedUseCase,
    ],
    [
      DI_SYMBOLS.IRemoveGroceryItemController,
      removeGroceryItemController,
      DI_SYMBOLS.IRemoveGroceryItemUseCase,
    ],
    [
      DI_SYMBOLS.IUpdateGroceryItemController,
      updateGroceryItemController,
      DI_SYMBOLS.IUpdateGroceryItemUseCase,
    ],
    [
      DI_SYMBOLS.IClearCheckedItemsController,
      clearCheckedItemsController,
      DI_SYMBOLS.IClearCheckedItemsUseCase,
    ],
    [
      DI_SYMBOLS.IClearGroceryListController,
      clearGroceryListController,
      DI_SYMBOLS.IClearGroceryListUseCase,
    ],
    [
      DI_SYMBOLS.IAddRecipesToListController,
      addRecipesToListController,
      DI_SYMBOLS.IAddRecipesToListUseCase,
    ],
    [
      DI_SYMBOLS.IAddPlanToListController,
      addPlanToListController,
      DI_SYMBOLS.IAddPlanToListUseCase,
    ],
    [
      DI_SYMBOLS.IListMealsToAddController,
      listMealsToAddController,
      DI_SYMBOLS.IListMealsToAddUseCase,
    ],
    [
      DI_SYMBOLS.ICleanUpGroceryListController,
      cleanUpGroceryListController,
      DI_SYMBOLS.ICleanUpGroceryListUseCase,
    ],
    [
      DI_SYMBOLS.IUndoCleanUpController,
      undoCleanUpController,
      DI_SYMBOLS.IUndoCleanUpUseCase,
    ],
    [
      DI_SYMBOLS.IGetCleanUpStateController,
      getCleanUpStateController,
      DI_SYMBOLS.IGetCleanUpStateUseCase,
    ],
  ] as const) {
    groceryModule
      .bind(controllerSymbol)
      .toHigherOrderFunction(controller, [
        useCaseSymbol,
        DI_SYMBOLS.ILoggerService,
      ]);
  }

  return groceryModule;
}
