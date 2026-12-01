// The model each AI task uses, as AI Gateway ids ("provider/model"), so tuning one is a
// one-line change (ux-plan D27). Spend is limited by the account's AI credit (D86).
export const AI_GATEWAY_MODELS = {
  // Opus for the careful read an import needs (ux-plan D36).
  recipeReader: "anthropic/claude-opus-5.5",
  // Opus too for Clean up (ux-plan D107), whose answer changes a shared catalog (D109).
  groceryCleaner: "anthropic/claude-opus-5.5",
} as const;
