export class DatabaseOperationError extends Error {
  constructor(message = "A database operation failed", options?: ErrorOptions) {
    super(message, options);
  }
}

export class NotFoundError extends Error {
  constructor(message = "Resource not found", options?: ErrorOptions) {
    super(message, options);
  }
}

export class InputParseError extends Error {
  constructor(message = "Invalid input", options?: ErrorOptions) {
    super(message, options);
  }
}

export class UnauthenticatedError extends Error {
  constructor(message = "Authentication required", options?: ErrorOptions) {
    super(message, options);
  }
}

export class UnauthorizedError extends Error {
  constructor(
    message = "You do not have permission to perform this action",
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

// Live updates aren't set up here (no key): there's nothing to listen to, and pages refresh
// instead. Expected where there's no key (tests, local), so it's not a failure.
export class LiveUpdatesOffError extends Error {
  constructor(message = "Live updates are off", options?: ErrorOptions) {
    super(message, options);
  }
}

// Why Clean up for Groceries (docs/ux-plan.md D107) didn't run or couldn't be undone.
export type CleanUpFailure =
  // Nothing on the list has an ingredient to group.
  | "nothing-to-clean"
  // It ran, and nothing's been added since (it runs once until something new is added).
  | "already-clean"
  // The list changed while the AI was answering, or since the clean-up, so Undo can't run.
  | "list-changed"
  | "cannot-undo"
  // The AI's answer didn't hold together, or there wasn't one.
  | "no-answer"
  | "budget-paused"
  | "service-unavailable";

export class CleanUpError extends Error {
  constructor(
    readonly reason: CleanUpFailure,
    message = "Couldn't clean up the list",
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

// Why reading a recipe with AI failed, as the person should hear it.
export type RecipeReadFailure =
  | "no-recipe-found"
  | "budget-paused"
  | "daily-limit"
  | "service-unavailable"
  // A PDF refused before it's read (D53): longer than MAX_PDF_PAGES, password-protected, or
  // not a PDF that opens.
  | "too-many-pages"
  | "locked-document"
  | "unreadable-document";

export class RecipeReadError extends Error {
  constructor(
    readonly reason: RecipeReadFailure,
    message = "Couldn't read the recipe",
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

// Why fetching a recipe's page failed (ux-plan P10.3), as the person should hear it.
export type PageFetchFailure =
  | "not-allowed"
  | "blocked"
  | "not-found"
  | "not-a-page"
  | "too-large"
  | "unreachable";

export class PageFetchError extends Error {
  constructor(
    readonly reason: PageFetchFailure,
    message = "Couldn't fetch the page",
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
