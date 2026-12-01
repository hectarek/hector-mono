// The model each AI task uses, as AI Gateway ids ("provider/model"), so tuning one is a
// one-line change (ux-plan D27). Spend is limited by the account's AI credit (D86).
export const AI_GATEWAY_MODELS = {
  // Opus for the careful read an import needs (ux-plan D36).
  recipeReader: "anthropic/claude-opus-5.5",
  // Sonnet for Clean up (ux-plan D107): on a 52-item list it gave Opus's answer in 29.5 s
  // against 47 s, for less (Hector, 2026-12-01).
  groceryCleaner: "anthropic/claude-sonnet-5.5",
} as const;
