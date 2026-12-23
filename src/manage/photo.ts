// Turns any product photo into the two versions the app uses, both on transparent PNG:
//   square  500×500, product up to 366 px tall standing at y=445 (product grid)
//   cropped 170×425, the same product close up; wide products get 300 px by their own height
// Sizes measured from the photos already in public/products.

export type Photo = { square: Blob; cropped: Blob; /** false: the background could not be told apart and is still there. */ clean: boolean };
export type Box = { x: number; y: number; w: number; h: number };
type Layout = { width: number; height: number; x: number; y: number; w: number; h: number };

const MAX_SIDE = 1600;
/**
 * How far (per channel) a pixel may be from the background colour and still count as background.
 * Low on purpose: at 12 and above, white tubes and boxes on white get eaten away.
 */
const TOLERANCE = 6;
const WIDE = 0.8;

/** Makes the background transparent, in place, starting from the edges so white inside the product stays. */
export function cutOut(px: Uint8ClampedArray, w: number, h: number): boolean {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => i * 4);
  if (corners.filter((c) => px[c + 3] < 16).length >= 2) return true; // already cut out
  const [r, g, b] = [0, 1, 2].map((ch) => corners.map((c) => px[c + ch]).sort((m, n) => m - n)[2]);
  const isBg = (i: number) =>
    px[i * 4 + 3] < 16 || (Math.abs(px[i * 4] - r) <= TOLERANCE && Math.abs(px[i * 4 + 1] - g) <= TOLERANCE && Math.abs(px[i * 4 + 2] - b) <= TOLERANCE);
  // A backdrop that is not one flat colour cannot be removed this way.
  if (corners.filter((c) => isBg(c / 4)).length < 3) return false;

  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  const visit = (i: number) => { if (!bg[i] && isBg(i)) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop()!, x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  for (let i = 0; i < bg.length; i++) {
    const x = i % w;
    // The product's outermost pixel is mixed with the background, so it goes too.
    const edge = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || bg[i - w] || bg[i + w];
    if (bg[i]) px[i * 4 + 3] = 0;
    else if (edge) px[i * 4 + 3] = Math.min(px[i * 4 + 3], 90);
  }
  return true;
}

/** The part of the picture that is not transparent. */
export function contentBox(px: Uint8ClampedArray, w: number, h: number): Box | null {
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] <= 16) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    bottom = y;
  }
  return right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

function stand(width: number, height: number, floor: number, box: Box, maxW: number, maxH: number): Layout {
  const scale = Math.min(maxW / box.w, maxH / box.h);
  const w = Math.round(box.w * scale), h = Math.round(box.h * scale);
  return { width, height, x: Math.round((width - w) / 2), y: floor - h, w, h };
}

export function layouts(box: Box): { square: Layout; cropped: Layout } {
  const square = stand(500, 500, 445, box, 280, 366);
  if (box.w / box.h < WIDE) return { square, cropped: stand(170, 425, 405, box, 142, 366) };
  const h = Math.round((280 * box.h) / box.w);
  return { square, cropped: { width: 300, height: h + 20, x: 10, y: 10, w: 280, h } };
}

function canvasOf(width: number, height: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
}

/** Throws when the file is not a picture the browser can read. */
export async function makePhoto(source: Blob): Promise<Photo> {
  const bitmap = await createImageBitmap(source);
  const shrink = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * shrink)), h = Math.max(1, Math.round(bitmap.height * shrink));
  const { canvas, ctx } = canvasOf(w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const data = ctx.getImageData(0, 0, w, h);
  const clean = cutOut(data.data, w, h);
  const box = contentBox(data.data, w, h);
  if (!box) throw new Error("empty picture");
  ctx.putImageData(data, 0, 0);

  const render = (l: Layout) => {
    const out = canvasOf(l.width, l.height);
    out.ctx.imageSmoothingQuality = "high";
    out.ctx.drawImage(canvas, box.x, box.y, box.w, box.h, l.x, l.y, l.w, l.h);
    return new Promise<Blob>((resolve, reject) => out.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
  };
  const { square, cropped } = layouts(box);
  return { square: await render(square), cropped: await render(cropped), clean };
}
