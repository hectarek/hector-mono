import { Badge } from "@repo/ui/components/badge";
import type { Holding, Party } from "../../lab/events";
import { DecodedTokens } from "./token-view";

type HoldingsPanelProps = { now: Holding[]; before: Holding[] };

const sameName = (a: Holding) => (b: Holding) =>
  a.party === b.party && a.name === b.name;
const sameThing = (a: Holding) => (b: Holding) =>
  sameName(a)(b) && a.value === b.value;

// Who holds what after the last step, with what that step added or took away.
export function HoldingsPanel({ now, before }: HoldingsPanelProps) {
  const gone = before.filter((item) => !now.some(sameName(item)));
  const parties = [...new Set([...now, ...gone].map(({ party }) => party))];
  if (parties.length === 0) return null;
  return (
    <aside aria-label="Who holds what" className="flex flex-col gap-4">
      <h3 className="font-heading font-semibold">Who holds what</h3>
      {parties.map((party) => (
        <PartyHoldings
          key={party}
          party={party}
          items={now.filter((item) => item.party === party)}
          gone={gone.filter((item) => item.party === party)}
          newsAbout={(item) => {
            if (before.some(sameThing(item))) return null;
            return before.some(sameName(item)) ? "Changed" : "New";
          }}
        />
      ))}
    </aside>
  );
}

type PartyHoldingsProps = {
  party: Party;
  items: Holding[];
  gone: Holding[];
  newsAbout: (item: Holding) => "New" | "Changed" | null;
};

function PartyHoldings({ party, items, gone, newsAbout }: PartyHoldingsProps) {
  return (
    <section className="rounded-lg border p-3 text-sm">
      <h4 className="font-medium">{party}</h4>
      <ul className="mt-2 flex flex-col gap-3">
        {items.map((item) => (
          <li key={`${item.name} ${item.value}`}>
            <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
              {item.name}
              {newsAbout(item) && <Badge>{newsAbout(item)}</Badge>}
            </p>
            <pre className="max-h-32 overflow-y-auto font-mono text-xs whitespace-pre-wrap break-all">
              {item.value}
            </pre>
            <DecodedTokens text={item.value} />
          </li>
        ))}
        {gone.map((item) => (
          <li
            key={`gone ${item.name} ${item.value}`}
            className="flex flex-wrap items-center gap-2 text-muted-foreground"
          >
            <span className="line-through">{item.name}</span>
            <Badge variant="outline">Gone</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
