import type { CheckIn } from "./model/check-in";
import { formatTime } from "./model/check-in";
import { meterFor } from "./model/feelings";

// The check-in as a picture: the picks, where they sit on the meter, and the time. One canvas
// is the preview, and its PNG is the shared file and the download, so what people see is what
// they send.
// Colors come from the theme's custom properties on <html> (mood-check-in.css).

const width = 1080;
const height = 720;
const pad = 72;
const font = '"Geist Variable", ui-sans-serif, system-ui, sans-serif';

const pillHeight = 112;
const pillGap = 24;
const pillTop = 168;
const pillMaxWidth = 560;

const meterSize = 324;
const meterLeft = width - pad - meterSize;
const cellGap = 4;
const centerGap = 12;

function themeColor(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(`--${name}`)
    .trim();
}

/** The largest size, at most `size`, at which the text fits in `maxWidth`. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  maxWidth: number,
): number {
  let fitted = size;
  ctx.font = `${weight} ${fitted}px ${font}`;
  while (ctx.measureText(text).width > maxWidth && fitted > 20) {
    fitted -= 2;
    ctx.font = `${weight} ${fitted}px ${font}`;
  }
  return fitted;
}

function drawPills(ctx: CanvasRenderingContext2D, checkIn: CheckIn): void {
  checkIn.feelings.forEach((feeling, index) => {
    const top = pillTop + index * (pillHeight + pillGap);
    const size = fitFont(ctx, feeling.word, 600, 52, pillMaxWidth - 96);
    const pillWidth = ctx.measureText(feeling.word).width + 96;

    ctx.fillStyle = themeColor(`mood-${feeling.quadrant}`);
    ctx.beginPath();
    ctx.roundRect(pad, top, pillWidth, pillHeight, pillHeight / 2);
    ctx.fill();

    ctx.fillStyle = themeColor(`mood-${feeling.quadrant}-on`);
    ctx.font = `600 ${size}px ${font}`;
    ctx.textBaseline = "middle";
    ctx.fillText(feeling.word, pad + 48, top + pillHeight / 2 + 2);
  });
}

/**
 * The whole meter in small squares, the picks filled with their solid color: the printed meter
 * when every pick is on it, the fuller one when a pick is a word only it has.
 */
function drawMeter(ctx: CanvasRenderingContext2D, checkIn: CheckIn): void {
  const picked = new Set(checkIn.feelings.map((feeling) => feeling.id));
  const meter = meterFor(checkIn.feelings);
  const [topLeft, , bottomLeft] = meter;
  const leftColumns = topLeft?.rows[0]?.length ?? 0;
  const rightColumns = meter[1]?.rows[0]?.length ?? 0;
  const topRows = topLeft?.rows.length ?? 0;
  const bottomRows = bottomLeft?.rows.length ?? 0;
  const columns = leftColumns + rightColumns;
  const rows = topRows + bottomRows;
  const cell =
    (meterSize - centerGap - (Math.max(columns, rows) - 2) * cellGap) /
    Math.max(columns, rows);

  meter.forEach((quadrant, quadrantIndex) => {
    const right = quadrantIndex % 2 === 1;
    const bottom = quadrantIndex >= 2;
    quadrant.rows.forEach((row, rowIndex) => {
      row.forEach((feeling, columnIndex) => {
        const column = (right ? leftColumns : 0) + columnIndex;
        const line = (bottom ? topRows : 0) + rowIndex;
        const x =
          meterLeft +
          column * (cell + cellGap) +
          (right ? centerGap - cellGap : 0);
        const y =
          pillTop +
          line * (cell + cellGap) +
          (bottom ? centerGap - cellGap : 0);
        ctx.fillStyle = picked.has(feeling.id)
          ? themeColor(`mood-${feeling.quadrant}`)
          : themeColor(`mood-${feeling.quadrant}-${feeling.strength}`);
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 5);
        ctx.fill();
      });
    });
  });
}

/** Draws the check-in into the canvas, which is also its on-screen preview, and returns it as a PNG. */
export async function drawCard(
  canvas: HTMLCanvasElement,
  checkIn: CheckIn,
): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`600 52px ${font}`),
    document.fonts.load(`500 32px ${font}`),
  ]);

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the picture");

  ctx.fillStyle = themeColor("background");
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = themeColor("muted-foreground");
  ctx.font = `600 36px ${font}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("How I'm feeling", pad, pad + 36);

  drawPills(ctx, checkIn);
  drawMeter(ctx, checkIn);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = themeColor("foreground");
  ctx.font = `500 32px ${font}`;
  ctx.fillText(formatTime(checkIn.at), pad, height - pad);

  // The site, top right, so whoever gets the picture can check in too.
  ctx.fillStyle = themeColor("muted-foreground");
  ctx.font = `500 24px ${font}`;
  ctx.textAlign = "right";
  ctx.fillText(location.host, width - pad, pad + 36);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The picture couldn't be made")),
      "image/png",
    );
  });
}
