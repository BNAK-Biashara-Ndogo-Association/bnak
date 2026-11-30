import { BUY_BNAK_COPY, POSTER_FORMATS, buyBnakFileName, buyBnakProfileUrl, buyBnakShareText, type BuyBnakProfile } from "@/lib/buy-bnak-rules";

export type BuyBnakAssets = {
  previewUrl: string;
  profileUrl: string;
  shareText: string;
  sharePng: Blob;
  a4Pdf: Blob;
  stickerPdf: Blob;
};

type Palette = {
  primary: string;
  primaryForeground: string;
  accent: string;
  green: string;
  background: string;
  foreground: string;
  card: string;
  muted: string;
};

type PosterKind = keyof typeof POSTER_FORMATS;

function resolvedPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not prepare the poster colours.");

  const hex = (token: string): string => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = styles.getPropertyValue(token).trim();
    context.fillRect(0, 0, 1, 1);
    const pixel = context.getImageData(0, 0, 1, 1).data;
    return `#${[pixel[0] ?? 0, pixel[1] ?? 0, pixel[2] ?? 0].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  };

  return {
    primary: hex("--primary"),
    primaryForeground: hex("--primary-foreground"),
    accent: hex("--accent"),
    green: hex("--brand-green"),
    background: hex("--background"),
    foreground: hex("--foreground"),
    card: hex("--card"),
    muted: hex("--muted-foreground"),
  };
}

function font(context: CanvasRenderingContext2D, weight: number, size: number, display = false) {
  context.font = `${weight} ${size}px "${display ? "Fraunces" : "DM Sans"}"`;
}

function wrappedLines(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function fittedLines(context: CanvasRenderingContext2D, text: string, options: { maxWidth: number; size: number; minSize: number; weight: number; maxLines: number; display?: boolean }) {
  for (let size = options.size; size >= options.minSize; size -= 1) {
    font(context, options.weight, size, options.display);
    const lines = wrappedLines(context, text, options.maxWidth);
    if (lines.length <= options.maxLines) return { lines, size };
  }
  font(context, options.weight, options.minSize, options.display);
  return { lines: wrappedLines(context, text, options.maxWidth), size: options.minSize };
}

function drawCenteredLines(context: CanvasRenderingContext2D, lines: string[], y: number, lineHeight: number) {
  lines.forEach((line, index) => context.fillText(line, 500, y + index * lineHeight));
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The member QR code could not be prepared."));
    image.src = source;
  });
}

async function renderPoster(kind: PosterKind, profile: BuyBnakProfile, qrSource: string, palette: Palette): Promise<Blob> {
  const format = POSTER_FORMATS[kind];
  const canvas = document.createElement("canvas");
  canvas.width = format.width;
  canvas.height = format.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the poster.");

  const baseHeight = kind === "a4" ? 1414 : kind === "share" ? 1250 : 1000;
  const compact = kind === "sticker";
  context.scale(format.width / 1000, format.width / 1000);
  context.fillStyle = palette.background;
  context.fillRect(0, 0, 1000, baseHeight);

  context.fillStyle = palette.primary;
  context.fillRect(0, 0, 600, compact ? 12 : 18);
  context.fillStyle = palette.green;
  context.fillRect(600, 0, 220, compact ? 12 : 18);
  context.fillStyle = palette.accent;
  context.fillRect(820, 0, 180, compact ? 12 : 18);

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = palette.primary;
  font(context, 700, compact ? 16 : 21);
  context.fillText("BIASHARA NDOGO ASSOCIATION OF KENYA", 500, compact ? 90 : kind === "share" ? 120 : 150);

  context.fillStyle = palette.accent;
  font(context, 800, compact ? 21 : 27);
  context.fillText(BUY_BNAK_COPY.proud, 500, compact ? 165 : kind === "share" ? 218 : 260);

  context.fillStyle = palette.primary;
  font(context, 800, compact ? 64 : kind === "share" ? 82 : 92, true);
  context.fillText("BUY BNAK", 500, compact ? 235 : kind === "share" ? 302 : 356);

  context.fillStyle = palette.green;
  font(context, 800, compact ? 23 : 31);
  context.fillText("SUPPORT LOCAL, GROW KENYA", 500, compact ? 274 : kind === "share" ? 348 : 408);

  const panelY = compact ? 310 : kind === "share" ? 392 : 460;
  const panelHeight = compact ? 112 : 142;
  context.fillStyle = palette.card;
  context.strokeStyle = palette.primary;
  context.lineWidth = compact ? 3 : 4;
  context.beginPath();
  context.roundRect(compact ? 60 : 90, panelY, compact ? 880 : 820, panelHeight, compact ? 18 : 24);
  context.fill();
  context.stroke();
  context.fillStyle = palette.primary;
  const business = fittedLines(context, profile.businessName, { maxWidth: compact ? 780 : 730, size: compact ? 34 : 45, minSize: compact ? 22 : 28, weight: 800, maxLines: 2, display: true });
  drawCenteredLines(context, business.lines, panelY + (business.lines.length === 1 ? panelHeight * 0.61 : panelHeight * 0.43), business.size * 1.08);

  context.fillStyle = palette.primary;
  font(context, 800, compact ? 18 : 25);
  const dutyY = compact ? 474 : kind === "share" ? 596 : 680;
  const duty = fittedLines(context, BUY_BNAK_COPY.duty, { maxWidth: compact ? 850 : 900, size: compact ? 18 : 25, minSize: compact ? 15 : 20, weight: 800, maxLines: 2 });
  drawCenteredLines(context, duty.lines, dutyY, duty.size * 1.25);
  context.fillStyle = palette.accent;
  font(context, 800, compact ? 20 : 27);
  context.fillText(BUY_BNAK_COPY.together, 500, compact ? 525 : kind === "share" ? 652 : 738);

  context.fillStyle = palette.foreground;
  const quoteY = compact ? 574 : kind === "share" ? 710 : 800;
  const quote = fittedLines(context, BUY_BNAK_COPY.message, { maxWidth: compact ? 790 : 760, size: compact ? 17 : 23, minSize: compact ? 14 : 19, weight: 500, maxLines: compact ? 4 : 4 });
  drawCenteredLines(context, quote.lines, quoteY, quote.size * 1.38);

  const qrImage = await loadImage(qrSource);
  const qrSize = compact ? 158 : kind === "share" ? 208 : 238;
  const qrY = compact ? 690 : kind === "share" ? 870 : 1000;
  context.fillStyle = palette.card;
  context.fillRect(500 - qrSize / 2 - 10, qrY - 10, qrSize + 20, qrSize + 20);
  context.drawImage(qrImage, 500 - qrSize / 2, qrY, qrSize, qrSize);
  context.fillStyle = palette.primary;
  font(context, 800, compact ? 18 : 24);
  context.fillText("SCAN TO SUPPORT THIS BUSINESS", 500, qrY + qrSize + (compact ? 34 : 44));
  context.fillStyle = palette.accent;
  font(context, 800, compact ? 22 : 29);
  context.fillText(profile.memberNumber, 500, qrY + qrSize + (compact ? 67 : 82));

  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The poster image could not be created.")), "image/png"));
}

async function renderPdf(kind: "a4" | "sticker", image: Blob): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const format = POSTER_FORMATS[kind];
  const page = pdf.addPage([format.pdfWidth, format.pdfHeight]);
  const embedded = await pdf.embedPng(await image.arrayBuffer());
  page.drawImage(embedded, { x: 0, y: 0, width: format.pdfWidth, height: format.pdfHeight });
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}

export async function buildBuyBnakAssets(profile: BuyBnakProfile, origin: string): Promise<BuyBnakAssets> {
  await document.fonts.ready;
  const palette = resolvedPalette();
  const profileUrl = buyBnakProfileUrl(origin, profile.memberNumber);
  const { toDataURL } = await import("qrcode");
  const qrSource = await toDataURL(profileUrl, {
    errorCorrectionLevel: "H",
    margin: 2,
    width: 800,
    color: { dark: palette.primary, light: palette.card },
  });

  const sharePng = await renderPoster("share", profile, qrSource, palette);
  const a4Png = await renderPoster("a4", profile, qrSource, palette);
  const stickerPng = await renderPoster("sticker", profile, qrSource, palette);
  const [a4Pdf, stickerPdf] = await Promise.all([renderPdf("a4", a4Png), renderPdf("sticker", stickerPng)]);
  return {
    previewUrl: URL.createObjectURL(sharePng),
    profileUrl,
    shareText: buyBnakShareText(profile, profileUrl),
    sharePng,
    a4Pdf,
    stickerPdf,
  };
}

export function downloadBuyBnakBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function buyBnakDownloadName(profile: BuyBnakProfile, kind: "a4" | "sticker" | "image"): string {
  return kind === "image" ? buyBnakFileName(profile.memberNumber, "share", "png") : buyBnakFileName(profile.memberNumber, kind, "pdf");
}
