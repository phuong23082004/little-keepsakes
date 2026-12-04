import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Sparkles, Undo2 } from 'lucide-react';
import type { AssetCatalogItem } from '../types/editor';

interface DoodlePadProps {
  onSaveSticker: (sticker: AssetCatalogItem) => void;
}

const PEN_SIZES = [
  { id: 'thin', label: 'Nét mảnh', size: 3, dotClass: 'w-1.5 h-1.5' },
  { id: 'medium', label: 'Nét vừa', size: 6, dotClass: 'w-2.5 h-2.5' },
  { id: 'thick', label: 'Nét đậm', size: 11, dotClass: 'w-3.5 h-3.5' },
] as const;

const PEN_COLORS = [
  { id: 'ink', label: 'Nâu mực', hex: '#433A33' },
  { id: 'sky', label: 'Xanh trời', hex: '#65B2D6' },
  { id: 'rose', label: 'Hồng đất', hex: '#B88688' },
  { id: 'sage', label: 'Xanh rêu', hex: '#6A8E7F' },
  { id: 'sun', label: 'Vàng nắng', hex: '#DFBA5B' },
];

export const DoodlePad: React.FC<DoodlePadProps> = ({ onSaveSticker }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const strokesRef = useRef<ImageData[]>([]);

  const [penSize, setPenSize] = useState<number>(6);
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].hex);
  const [hasInk, setHasInk] = useState(false);

  // Khởi tạo canvas độ phân giải cao (600x360) với nền hoàn toàn trong suốt
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 600;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    strokesRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (strokesRef.current.length > 25) {
      strokesRef.current.shift();
    }

    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.fillStyle = penColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, penSize / 2, 0, Math.PI * 2);
    ctx.fill();
    setHasInk(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = lastPointRef.current;
    if (!canvas || !ctx || !prev) return;

    const pt = getCanvasPoint(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndoStroke = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = strokesRef.current.pop();
    if (!canvas || !ctx || !prev) return;
    ctx.putImageData(prev, 0, 0);
    // Kiểm tra còn nét mực không
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let anyAlpha = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 10) {
        anyAlpha = true;
        break;
      }
    }
    setHasInk(anyAlpha);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    strokesRef.current = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  };

  const handleSaveAsSticker = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !hasInk) return;

    const w = canvas.width;
    const h = canvas.height;
    const { data } = ctx.getImageData(0, 0, w, h);

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return;

    const pad = 14;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const octx = out.getContext('2d');
    if (!octx) return;
    octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);

    const dataUrl = out.toDataURL('image/png');
    onSaveSticker({
      id: `doodle-${Date.now().toString(36)}`,
      label: 'Sticker vẽ tay',
      src: dataUrl,
      category: 'sticker',
      defaultWidthPct: 22,
    });

    handleClear();
  };

  return (
    <div className="pt-3 border-t border-[#EDE3DA] space-y-3">
      <div>
        <h3 className="font-handwriting text-2xl font-semibold text-[#433A33]">
          Tự tạo sticker
        </h3>
        <p className="text-xs text-[#84786E]">
          Vẽ một hình nhỏ xinh mang dấu ấn riêng của bạn.
        </p>
      </div>

      {/* Khung vẽ tay tự do nền trong suốt (hiển thị lưới chấm mờ để dễ căn) */}
      <div className="relative rounded-2xl bg-white border border-[#DFD4CA] overflow-hidden shadow-2xs">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(132,120,110,0.22) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        {!hasInk && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="font-handwriting text-xl text-[#BEB2A6]">
              Vẽ tự do tại đây...
            </span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-[5/3] block touch-none cursor-crosshair"
        />
      </div>

      {/* Thanh chọn độ dày nét, màu nét và xóa nét */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[#84786E]">Bút</span>
          <div className="inline-flex items-center bg-[#EFE7DF] p-0.5 rounded-xl">
            {PEN_SIZES.map((p) => {
              const active = penSize === p.size;
              return (
                <button
                  key={p.id}
                  type="button"
                  title={p.label}
                  onClick={() => setPenSize(p.size)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    active ? 'bg-white shadow-2xs' : 'hover:bg-white/50'
                  }`}
                >
                  <span className={`${p.dotClass} rounded-full bg-[#433A33]`} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {PEN_COLORS.map((c) => {
            const active = penColor === c.hex;
            return (
              <button
                key={c.id}
                type="button"
                title={c.label}
                onClick={() => setPenColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                  active
                    ? 'ring-2 ring-[#65B2D6] ring-offset-2 ring-offset-[#FAF6F2] scale-110'
                    : 'hover:scale-105'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!hasInk}
            onClick={handleUndoStroke}
            title="Hoàn tác nét vừa vẽ"
            className="p-1.5 rounded-lg text-[#6E6259] hover:bg-[#EFE7DF] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!hasInk}
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-xs text-[#84786E] hover:text-[#C45E5E] disabled:opacity-40 px-2 py-1 rounded-lg hover:bg-[#FCEAEA]/60 cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="w-3.5 h-3.5" />
            Xóa nét
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={!hasInk}
        onClick={handleSaveAsSticker}
        className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] disabled:opacity-50 text-white font-medium text-sm py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
      >
        <Sparkles className="w-4 h-4" />
        Lưu thành sticker
      </button>

      <p className="text-[11px] text-center text-[#84786E]">
        Nét vẽ tay của bạn được lưu với nền trong suốt và dán lên trang ngay.
      </p>
    </div>
  );
};
