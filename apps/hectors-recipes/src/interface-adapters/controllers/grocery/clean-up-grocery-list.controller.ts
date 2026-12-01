import { z } from "zod";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type { ICleanUpGroceryListUseCase } from "@/src/application/use-cases/grocery/clean-up-grocery-list.use-case";
import {
  InputParseError,
  UnauthenticatedError,
} from "@/src/entities/errors/common";
import type { CleanUpResult } from "@/src/entities/grocery-cleanup";

const inputSchema = z.object({ spaceId: z.uuid() });

export type ICleanUpGroceryListController = ReturnType<
  typeof cleanUpGroceryListController
>;

export const cleanUpGroceryListController = (
  useCase: ICleanUpGroceryListUseCase,
  loggerService: ILoggerService,
) => {
  const logger = loggerService.child({
    layer: "controller",
    op: "cleanUpGroceryList",
  });

  return async (
    input: unknown,
    userId: string | undefined,
  ): Promise<CleanUpResult> => {
    logger.debug("Validating input", { hasUserId: !!userId });

    if (!userId) {
      throw new UnauthenticatedError("Must be logged in");
    }

    const { data, error: parseError } = inputSchema.safeParse(input);
    if (parseError) {
      throw new InputParseError("Invalid input", { cause: parseError });
    }

    return useCase(data.spaceId, userId);
  };
};
