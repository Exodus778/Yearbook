type ExportCardInput = {
  imageUrl: string;
  year: string;
  page: number;
  total: number;
  eyebrow: string;
  headline: string;
  body: string;
  closing: string;
};
const W = 1080,
  H = 1350,
  PAD = 88;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function createCardPng(input: ExportCardInput): Promise<Blob> {
  await document.fonts?.ready;
  const image = new Image();
  image.src = input.imageUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () =>
      reject(new Error("Could not load the card illustration."));
  });
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image export is not supported in this browser.");
  const scale = Math.max(W / image.width, H / image.height);
  const iw = image.width * scale,
    ih = image.height * scale;
  ctx.drawImage(image, (W - iw) / 2, (H - ih) / 2, iw, ih);

  const overlay = ctx.createLinearGradient(0, 0, W, H);
  overlay.addColorStop(0, "rgba(16, 25, 19, 0.76)");
  overlay.addColorStop(0.55, "rgba(16, 25, 19, 0.66)");
  overlay.addColorStop(1, "rgba(16, 25, 19, 0.58)");
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#f4eee2";
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillText(`YEARBOOK  ${input.year}`, PAD, 70);
  ctx.textAlign = "right";
  ctx.fillText(
    `${String(input.page).padStart(2, "0")} / ${String(input.total).padStart(2, "0")}`,
    W - PAD,
    70,
  );
  ctx.textAlign = "left";

  ctx.fillStyle = "#e9d7b8";
  ctx.font = '500 23px "DM Mono", monospace';
  const eyebrowLines = wrap(ctx, input.eyebrow.toUpperCase(), W - PAD * 2);
  let y = 430;
  eyebrowLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, PAD, y);
    y += 34;
  });
  y += 22;

  const headline = input.headline.trim();
  let size = headline.length > 28 ? 84 : headline.length > 17 ? 100 : 116;
  let headlineLines: string[] = [];
  do {
    ctx.font = `700 ${size}px "DM Sans", sans-serif`;
    headlineLines = wrap(ctx, headline, W - PAD * 2);
    if (headlineLines.length <= 4) break;
    size -= 4;
  } while (size >= 48);
  headlineLines.slice(0, 4).forEach((line) => {
    ctx.fillStyle = "#fffaf0";
    ctx.fillText(line, PAD, y);
    y += size * 1.08;
  });

  y = Math.max(y + 35, 900);
  ctx.shadowBlur = 8;
  let bodySize = 37;
  let bodyLines: string[] = [];
  do {
    ctx.font = `400 ${bodySize}px "DM Sans", sans-serif`;
    bodyLines = wrap(ctx, input.body, W - PAD * 2);
    if (bodyLines.length <= 4) break;
    bodySize -= 2;
  } while (bodySize >= 29);
  bodyLines.slice(0, 4).forEach((line) => {
    ctx.fillStyle = "#f3eee4";
    ctx.fillText(line, PAD, y);
    y += bodySize * 1.4;
  });
  if (input.page === input.total && input.closing) {
    y += 22;
    ctx.font = '600 27px "DM Mono", monospace';
    ctx.fillStyle = "#f0c394";
    wrap(ctx, input.closing, W - PAD * 2)
      .slice(0, 2)
      .forEach((line) => {
        ctx.fillText(line, PAD, y);
        y += 38;
      });
  }

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#f4eee2";
  ctx.globalAlpha = 0.8;
  ctx.font = '500 19px "DM Mono", monospace';
  ctx.fillText("YOU MADE THIS.", PAD, H - 78);
  ctx.globalAlpha = 1;
  ctx.textAlign = "right";
  ctx.fillStyle = "#edb992";
  ctx.font = "30px sans-serif";
  ctx.fillText("✳", W - PAD, H - 84);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("Could not create the image file.")),
      "image/png",
    ),
  );
}
