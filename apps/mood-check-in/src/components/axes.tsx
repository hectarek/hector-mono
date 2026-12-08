// The meter's two axes, as on the printed meter: a double-headed arrow up the left edge for
// energy and one along the bottom for pleasantness, each labeled at its middle. The meter
// pins both to the frame's edges. Each label sits on a zero-size sticky anchor held at the
// middle of the frame, so it stays in view while the meter pans.

/** A filled arrowhead pointing up; rotate it for the other directions. */
function Arrowhead({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 8 8" className={className}>
      <path d="M4 0 L0 8 L8 8 Z" fill="currentColor" />
    </svg>
  );
}

/** Energy: the full height of the meter, at its left. */
export function EnergyAxis() {
  return (
    <div className="sticky left-0 z-10 flex w-7 shrink-0 flex-col justify-center bg-background text-muted-foreground">
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-current" />
      <Arrowhead className="absolute top-0 left-1/2 size-2 -translate-x-1/2" />
      <Arrowhead className="absolute bottom-0 left-1/2 size-2 -translate-x-1/2 rotate-180" />
      <div className="sticky top-1/2 bottom-1/2 h-0">
        <span className="absolute left-1/2 -translate-1/2 -rotate-90 bg-background px-1.5 text-xs font-medium tracking-wide whitespace-nowrap uppercase">
          Energy
        </span>
      </div>
    </div>
  );
}

/** Pleasantness: the full width of the meter, along its bottom. */
export function PleasantnessAxis() {
  return (
    <div className="relative flex flex-1 justify-center text-muted-foreground">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-current" />
      <Arrowhead className="absolute top-1/2 left-0 size-2 -translate-y-1/2 -rotate-90" />
      <Arrowhead className="absolute top-1/2 right-0 size-2 -translate-y-1/2 rotate-90" />
      <div className="sticky right-1/2 left-1/2 w-0">
        <span className="absolute top-1/2 -translate-1/2 bg-background px-1.5 text-xs font-medium tracking-wide whitespace-nowrap uppercase">
          Pleasantness
        </span>
      </div>
    </div>
  );
}
