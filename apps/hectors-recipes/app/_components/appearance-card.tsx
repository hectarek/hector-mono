"use client";

import { SettingsCard } from "@neondatabase/auth/react";
import { Button } from "@repo/ui/components/button";
import { useTheme } from "@repo/ui/components/theme-provider";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { ACCOUNT_CARD } from "@/app/_lib/account-cards";

const MODES = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

const noSubscription = () => () => {};

// Neon's SettingsCard, so it matches the account cards it sits under, flat as they are.
export function AppearanceCard() {
  const { theme, setTheme } = useTheme();
  // The choice is saved in localStorage, so the server can't know it: select nothing
  // until hydrated, or the server and client HTML disagree.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return (
    <SettingsCard
      classNames={ACCOUNT_CARD}
      title="Appearance"
      description="Light or dark, or match your device's setting."
      instructions="Saved on this device."
    >
      {/* px-6 matches the padding of Neon's own card content. A choice as the day pickers'
          (D114): picked fills with primary, the rest a chip with an edge. */}
      <fieldset className="grid grid-cols-3 gap-2 px-6">
        <legend className="sr-only">Appearance</legend>
        {MODES.map(({ value, label, Icon }) => {
          const chosen = hydrated && theme === value;
          return (
            <Button
              key={value}
              type="button"
              size="lg"
              variant={chosen ? "default" : "bordered"}
              aria-pressed={chosen}
              onClick={() => setTheme(value)}
            >
              <Icon data-icon="inline-start" />
              {label}
            </Button>
          );
        })}
      </fieldset>
    </SettingsCard>
  );
}
