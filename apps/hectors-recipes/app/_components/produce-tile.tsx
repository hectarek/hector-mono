import { cn } from "@repo/ui/lib/utils";
import { ProduceArt } from "@/app/_components/produce-art";
import { type Produce, produceFor } from "@/src/entities/produce";

// A soft tint of each drawing's own colour (docs/ux-plan.md D118). A tint is the colour at low
// strength over the page, so dark mode gets its own without values of its own.
const TINT: Record<Produce, string> = {
  tomato: "bg-chart-1/25",
  carrot: "bg-chart-2/25",
  lemon: "bg-chart-3/30",
  basil: "bg-chart-4/25",
  plum: "bg-chart-5/25",
  chili: "bg-chart-1/25",
  garlic: "bg-produce-tan/30",
  avocado: "bg-chart-4/25",
  eggplant: "bg-produce-aubergine/20",
  mushroom: "bg-produce-tan/35",
  broccoli: "bg-chart-4/25",
  onion: "bg-chart-5/25",
  pepper: "bg-chart-3/30",
};

const SIZES = {
  card: {
    tile: "aspect-4/3 p-3 text-5xl",
    art: "-right-1 -bottom-2 size-20",
  },
  cover: {
    tile: "aspect-5/2 rounded-xl p-5 text-7xl",
    art: "right-3 -bottom-3 size-36",
  },
} as const;

// A recipe with no photo, or whose photo no longer loads (D118): its drawing on a tint of its
// colour, and the title's first letter.
export function ProduceTile({
  recipe,
  size,
}: {
  recipe: { id: string; title: string };
  size: keyof typeof SIZES;
}) {
  const produce = produceFor(recipe);
  return (
    <div
      aria-hidden
      className={cn(
        "font-heading text-foreground relative flex items-end overflow-hidden leading-none",
        TINT[produce],
        SIZES[size].tile,
      )}
    >
      {recipe.title.charAt(0).toUpperCase()}
      <ProduceArt
        produce={produce}
        className={cn("absolute", SIZES[size].art)}
      />
    </div>
  );
}
