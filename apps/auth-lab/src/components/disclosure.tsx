import { Button } from "@repo/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import type { ReactNode } from "react";

type DisclosureProps = { label: string; children: ReactNode };

// Something extra that stays closed until you want it.
export function Disclosure({ label, children }: DisclosureProps) {
  return (
    <Collapsible>
      <CollapsibleTrigger
        className="-ml-2.5"
        render={<Button variant="quiet" size="sm" />}
      >
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
