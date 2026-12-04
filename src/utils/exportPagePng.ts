import { FONT_OPTIONS } from '../data/catalog';
import type {
  CanvasItem,
  PaperStyleId,
  PhotoCanvasItem,
  ScrapbookPage,
  TextCanvasItem,
} from '../types/editor';

const EXPORT_W = 1200;
const EXPORT_H = 1600;
const REF_CANVAS_W = 460;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function getFontFamily(fontId: TextCanvasItem['font']): string {
  return FONT_OPTIONS.find((f) => f.id === fontId)?.fontFamily ?? '"Mali", "Patrick Hand", cursive';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawPaperBackground(ctx: CanvasRenderingContext2D, style: PaperStyleId) {
  const scale = EXPORT_W / REF_CANVAS_W;

  if (style === 'plain') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
  } else if (style === 'cream') {
    ctx.fillStyle = '#F2E4D9';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    const step = 14 * scale;
    ctx.fillStyle = 'rgba(132, 120, 110, 0.06)';
    for (let y = step / 2; y < EXPORT_H; y += step) {
      for (let x = step / 2; x < EXPORT_W; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 0.75 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'grid') {
    ctx.fillStyle = '#F6FAFC';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    const step = 22 * scale;
    ctx.strokeStyle = 'rgba(101, 178, 214, 0.16)';
    ctx.lineWidth = Math.max(1, scale * 0.8);
    ctx.beginPath();
    for (let x = step; x < EXPORT_W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, EXPORT_H);
    }
    for (let y = step; y < EXPORT_H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(EXPORT_W, y);
    }
    ctx.stroke();
  } else if (style === 'blush') {
    ctx.fillStyle = '#F0E5E2';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    const step = 16 * scale;
    ctx.fillStyle = 'rgba(184, 134, 136, 0.08)';
    for (let y = step / 2; y < EXPORT_H; y += step) {
      for (let x = step / 2; x < EXPORT_W; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 0.75 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'dots') {
    ctx.fillStyle = '#FCF8F3';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    const step = 18 * scale;
    ctx.fillStyle = 'rgba(132, 120, 110, 0.24)';
    for (let y = step / 2; y < EXPORT_H; y += step) {
      for (let x = step / 2; x < EXPORT_W; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'lined') {
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    const step = 28 * scale;
    ctx.strokeStyle = 'rgba(101, 178, 214, 0.22)';
    ctx.lineWidth = Math.max(1, scale * 0.8);
    ctx.beginPath();
    for (let y = step; y < EXPORT_H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(EXPORT_W, y);
    }
    ctx.stroke();
  }

  // Gáy sổ nhẹ bên mép trái
  const spineGrad = ctx.createLinearGradient(0, 0, 12 * scale, 0);
  spineGrad.addColorStop(0, 'rgba(67, 58, 51, 0.07)');
  spineGrad.addColorStop(1, 'rgba(67, 58, 51, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 12 * scale, EXPORT_H);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawTextItem(ctx: CanvasRenderingContext2D, item: TextCanvasItem) {
  const scale = EXPORT_W / REF_CANVAS_W;
  const cx = (item.x / 100) * EXPORT_W;
  const cy = (item.y / 100) * EXPORT_H;
  const boxW = (item.widthPct / 100) * EXPORT_W;
  const fontSizePx = item.fontSize * scale;
  const lineHeight =
    fontSizePx *
    (item.font === 'caveat' || item.font === 'dancing' || item.font === 'patrick'
      ? 1.25
      : 1.35);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((item.rotation * Math.PI) / 180);

  ctx.font = `${fontSizePx}px ${getFontFamily(item.font)}`;
  ctx.fillStyle = item.color;
  ctx.textBaseline = 'middle';

  const align = item.align ?? 'center';
  ctx.textAlign = align;

  const lines = wrapTextLines(ctx, item.text, Math.max(20, boxW - 8 * scale));
  const totalH = lines.length * lineHeight;
  const startY = -totalH / 2 + lineHeight / 2;
  const textX =
    align === 'left'
      ? -boxW / 2 + 4 * scale
      : align === 'right'
        ? boxW / 2 - 4 * scale
        : 0;

  lines.forEach((line, idx) => {
    ctx.fillText(line, textX, startY + idx * lineHeight);
  });

  ctx.restore();
}

async function drawPhotoItem(ctx: CanvasRenderingContext2D, item: PhotoCanvasItem) {
  const scale = EXPORT_W / REF_CANVAS_W;
  const img = await loadImage(item.src);
  const cx = (item.x / 100) * EXPORT_W;
  const cy = (item.y / 100) * EXPORT_H;
  const cardW = (item.widthPct / 100) * EXPORT_W;

  const padSide = (item.frameStyle === 'rounded' ? 6 : 8) * scale;
  const padTop = padSide;
  const imgW = cardW - padSide * 2;
  const imgH = imgW * (3 / 4);
  const hasCaption = Boolean(item.caption && item.frameStyle !== 'rounded');
  const captionFontSize = 14 * scale;
  const padBottom =
    item.frameStyle === 'rounded'
      ? padSide
      : hasCaption
        ? 18 * scale + captionFontSize * 1.15
        : 16 * scale;
  const cardH = padTop + imgH + padBottom;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((item.rotation * Math.PI) / 180);

  // Đổ bóng khung ảnh
  ctx.save();
  ctx.shadowColor = 'rgba(67, 58, 51, 0.14)';
  ctx.shadowBlur = 16 * scale;
  ctx.shadowOffsetY = 6 * scale;
  ctx.fillStyle = '#FFFFFF';
  if (item.frameStyle === 'rounded') {
    drawRoundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 16 * scale);
    ctx.fill();
  } else {
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
  }
  ctx.restore();

  if (item.frameStyle === 'polaroid') {
    ctx.strokeStyle = '#DCECEE';
    ctx.lineWidth = Math.max(1, scale);
    ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);
  }

  // Cắt ảnh theo khung 4:3 (object-cover)
  const imgX = -cardW / 2 + padSide;
  const imgY = -cardH / 2 + padTop;
  ctx.save();
  if (item.frameStyle === 'rounded') {
    drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 12 * scale);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(imgX, imgY, imgW, imgH);
    ctx.clip();
  }

  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = imgW / imgH;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
  ctx.restore();

  // Chú thích viết tay bên dưới ảnh
  if (hasCaption) {
    ctx.font = `${captionFontSize}px "Mali", "Patrick Hand", cursive`;
    ctx.fillStyle = '#433A33';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      item.caption,
      0,
      imgY + imgH + (padBottom - 4 * scale) / 2,
      cardW - padSide * 2
    );
  }

  // Băng keo washi
  if (item.frameStyle !== 'rounded') {
    ctx.save();
    ctx.translate(0, -cardH / 2 - 2 * scale);
    ctx.rotate((-2 * Math.PI) / 180);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = item.tapeColor ?? '#B8D8E6';
    ctx.fillRect(-24 * scale, -8 * scale, 48 * scale, 16 * scale);
    ctx.restore();
  }
  if (item.frameStyle === 'washi') {
    ctx.save();
    ctx.translate(cardW / 2 - 22 * scale, cardH / 2 - 1 * scale);
    ctx.rotate((-14 * Math.PI) / 180);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = item.tapeColor ?? '#E8C5BA';
    ctx.fillRect(-20 * scale, -7 * scale, 40 * scale, 14 * scale);
    ctx.restore();
  }

  ctx.restore();
}

export async function exportPageToPng(
  page: ScrapbookPage,
  pageNumber: number,
  bookTitle: string
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_W;
  canvas.height = EXPORT_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không khởi tạo được canvas xuất ảnh.');

  drawPaperBackground(ctx, page.paperStyle);

  const orderedItems: CanvasItem[] = [...page.items].sort((a, b) => a.zIndex - b.zIndex);

  for (const item of orderedItems) {
    if (item.type === 'text') {
      drawTextItem(ctx, item);
    } else if (item.type === 'asset') {
      const img = await loadImage(item.src);
      const cx = (item.x / 100) * EXPORT_W;
      const cy = (item.y / 100) * EXPORT_H;
      const w = (item.widthPct / 100) * EXPORT_W;
      const h = (img.naturalHeight / img.naturalWidth) * w;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else if (item.type === 'photo') {
      await drawPhotoItem(ctx, item);
    }
  }

  // Số trang ở góc dưới bên phải
  const scale = EXPORT_W / REF_CANVAS_W;
  ctx.save();
  ctx.font = `${12 * scale}px "Lora", Georgia, serif`;
  ctx.fillStyle = 'rgba(132, 120, 110, 0.8)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(pageNumber).padStart(2, '0'), EXPORT_W - 16 * scale, EXPORT_H - 12 * scale);
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Không thể tạo tệp PNG.');

  const slug = (bookTitle || 'so-luu-but')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${slug || 'so-luu-but'}-trang-${String(pageNumber).padStart(2, '0')}.png`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
