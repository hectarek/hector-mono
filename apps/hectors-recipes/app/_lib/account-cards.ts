import type { SettingsCardClassNames } from "@neondatabase/auth/react";

// Account's cards come from Neon's sign-in kit; these make them the app's own flat card
// (docs/ux-plan.md D117): no shadow, and no grey band under the fields.
export const ACCOUNT_CARD: SettingsCardClassNames = {
  base: "shadow-none",
  footer: "border-t-0 bg-transparent",
};
