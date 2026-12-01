import { z } from "zod";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type {
  CleanUpState,
  IGetCleanUpStateUseCase,
} from "@/src/application/use-cases/grocery/get-clean-up-state.use-case";
import {
  InputParseError,
  UnauthenticatedError,
} from "@/src/entities/errors/common";

const inputSchema = z.object({ spaceId: z.uuid() });

export type IGetCleanUpStateController = ReturnType<
  typeof getCleanUpStateController
>;

export const getCleanUpStateController = (
  useCase: IGetCleanUpStateUseCase,
  loggerService: ILoggerService,
) => {
  const logger = loggerService.child({
    layer: "controller",
    op: "getCleanUpState",
  });

  return async (
    input: unknown,
    userId: string | undefined,
  ): Promise<CleanUpState> => {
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
