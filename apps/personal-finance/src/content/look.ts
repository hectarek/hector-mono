// How a page, a topic or a step is drawn in the site's Stickers look: a field of colour and the
// sticker on it (the design system's Band and TopicTile). The theme styles each field through
// data-field; app/_components/sticker.tsx draws each sticker. A topic's field and sticker go
// together everywhere it shows: its tile, its page's band and its link preview.
type Field = "mint" | "gold" | "deep" | "green" | "sage" | "kraft" | "ink";

export type StickerName =
  | "jar"
  | "coins"
  | "house"
  | "bars"
  | "card"
  | "banknote"
  | "key"
  | "tax-form"
  | "price-tag"
  | "flag"
  | "calculator"
  | "car"
  | "money-bag"
  | "umbrella"
  | "grad-cap"
  | "no"
  | "yes";

export type Look = { field: Field; sticker: StickerName | null };
