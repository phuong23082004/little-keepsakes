import React, { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, RotateCcw, RotateCw, Sparkles, X } from 'lucide-react';
import { ACCESSORY_ASSETS, MASCOT_ASSETS } from '../data/catalog';
import { useDoubleTap } from '../hooks/useDoubleTap';
import type { AssetCatalogItem } from '../types/editor';

interface EquippedAccessory {
  asset: AssetCatalogItem;
  x: number;
  y: number;
  widthPct: number;
  rotation: number;
}

interface MascotStudioProps {
  onPlaceDressedMascot: (asset: AssetCatalogItem) => void;
  isMobileLayout?: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Kết hợp nhân vật nền và các phụ kiện đã căn chỉnh thành 1 ảnh PNG trong suốt
 */
async function renderCompositeMascot(
  mascot: AssetCatalogItem,
  equipped: EquippedAccessory[]
): Promise<string> {
  const size = 760;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return mascot.src;

  const mascotImg = await loadImage(mascot.src);
  const mascotBoxWidth = size * 0.56;
  const mascotScale = mascotBoxWidth / mascotImg.naturalWidth;
  const mW = mascotImg.naturalWidth * mascotScale;
  const mH = mascotImg.naturalHeight * mascotScale;
  const mX = (size - mW) / 2;
  const mY = (size - mH) / 2 + size * 0.04;
  ctx.drawImage(mascotImg, mX, mY, mW, mH);

  for (const item of equipped) {
    const accImg = await loadImage(item.asset.src);
    const accW = (item.widthPct / 100) * size;
    const accH = (accImg.naturalHeight / accImg.naturalWidth) * accW;
    const cx = (item.x / 100) * size;
    const cy = (item.y / 100) * size;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.drawImage(accImg, -accW / 2, -accH / 2, accW, accH);
    ctx.restore();
  }

  // Cắt gọn viền trong suốt thừa để khung chọn trên trang 3:4 vừa khít
  const imgData = ctx.getImageData(0, 0, size, size);
  const { data } = imgData;
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX >= minX && maxY >= minY) {
    const pad = 12;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(size - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(size - cy, maxY - minY + 1 + pad * 2);
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const octx = out.getContext('2d');
    if (octx) {
      octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
      return out.toDataURL('image/png');
    }
  }

  return canvas.toDataURL('image/png');
}

export const MascotStudio: React.FC<MascotStudioProps> = ({
  onPlaceDressedMascot,
  isMobileLayout = false,
}) => {
  const [selectedMascot, setSelectedMascot] = useState<AssetCatalogItem>(MASCOT_ASSETS[0]);
  const [equipped, setEquipped] = useState<EquippedAccessory[]>([]);
  const [selectedAccId, setSelectedAccId] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<
    | {
        kind: 'move';
        id: string;
        startClientX: number;
        startClientY: number;
        startX: number;
        startY: number;
      }
    | {
        kind: 'rotate';
        id: string;
        centerX: number;
        centerY: number;
      }
    | null
  >(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      if (drag.kind === 'move') {
        const rect = stage.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
        const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
        const nextX = Math.max(10, Math.min(90, drag.startX + dxPct));
        const nextY = Math.max(8, Math.min(92, drag.startY + dyPct));

        setEquipped((prev) =>
          prev.map((item) =>
            item.asset.id === drag.id ? { ...item, x: nextX, y: nextY } : item
          )
        );
      } else if (drag.kind === 'rotate') {
        const angleRad = Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        if (Math.abs(deg) <= 3) deg = 0;

        setEquipped((prev) =>
          prev.map((item) =>
            item.asset.id === drag.id ? { ...item, rotation: deg } : item
          )
        );
      }
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const getDefaultPlacement = (
    acc: AssetCatalogItem,
    mascotId: string
  ): Omit<EquippedAccessory, 'asset'> => {
    if (acc.accessorySlot === 'eyes') {
      return {
        x: 50,
        y: mascotId === 'mascot-usagi' ? 54 : 49,
        widthPct: 38,
        rotation: 0,
      };
    }
    return {
      x: 50,
      y: mascotId === 'mascot-usagi' ? 25 : 22,
      widthPct: 44,
      rotation: 0,
    };
  };

  const toggleAccessory = (acc: AssetCatalogItem) => {
    const exists = equipped.some((e) => e.asset.id === acc.id);
    if (exists) {
      setEquipped((prev) => prev.filter((e) => e.asset.id !== acc.id));
      if (selectedAccId === acc.id) setSelectedAccId(null);
    } else {
      const defaults = getDefaultPlacement(acc, selectedMascot.id);
      setEquipped((prev) => [...prev, { asset: acc, ...defaults }]);
      setSelectedAccId(acc.id);
    }
  };

  const handlePlaceOnPage = async () => {
    if (isComposing) return;
    if (equipped.length === 0) {
      onPlaceDressedMascot(selectedMascot);
      return;
    }
    setIsComposing(true);
    try {
      const compositeUrl = await renderCompositeMascot(selectedMascot, equipped);
      const labelNames = equipped.map((e) => e.asset.label).join(', ');
      onPlaceDressedMascot({
        id: `dressed-${selectedMascot.id}-${Date.now()}`,
        label: `${selectedMascot.label} (${labelNames})`,
        src: compositeUrl,
        category: 'mascot',
        defaultWidthPct: 24,
      });
    } catch {
      onPlaceDressedMascot(selectedMascot);
    } finally {
      setIsComposing(false);
    }
  };

  const triggerDoubleTapStage = useDoubleTap<void>(() => {
    void handlePlaceOnPage();
  });

  const selectedAcc = equipped.find((e) => e.asset.id === selectedAccId) ?? null;

  return (
    <div className={isMobileLayout ? 'pt-2.5 space-y-3.5' : 'space-y-4'}>
      <div>
        <h2 className="font-handwriting text-2xl font-semibold text-[#433A33]">
          Phối đồ cho người bạn nhỏ
        </h2>
        <p className="text-xs text-[#84786E]">
          Chọn nhân vật nền, đeo phụ kiện và kéo chỉnh vị trí ngay trong chiếc đĩa.
        </p>
      </div>

      {/* Sân khấu chiếc đĩa phối đồ */}
      <div className="bg-[#DCECEE]/55 border border-[#C7E0E8] rounded-2xl p-3 flex flex-col items-center">
        <div
          ref={stageRef}
          onPointerDown={() => setSelectedAccId(null)}
          onClick={() => triggerDoubleTapStage('mascot-stage', undefined)}
          className={`relative ${
            isMobileLayout ? 'w-36 h-36' : 'w-48 h-48'
          } rounded-full bg-gradient-to-b from-white via-[#F9FBFD] to-[#E9F1F4] border-[5px] border-white shadow-[0_8px_22px_rgba(67,58,51,0.12)] ring-1 ring-[#C6DCE3] flex items-center justify-center select-none touch-none overflow-hidden`}
        >
          {/* Viền lòng đĩa trang trí */}
          <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-[#B7D5DF]" />

          {/* Nơ xanh nhỏ trang trí quanh viền đĩa */}
          <span className="pointer-events-none absolute top-1 text-[10px] text-[#65B2D6]">
            ⋈
          </span>
          <span className="pointer-events-none absolute bottom-1 text-[10px] text-[#65B2D6]">
            ⋈
          </span>

          {/* Nhân vật nền */}
          <img
            src={selectedMascot.src}
            alt={selectedMascot.label}
            draggable={false}
            className="w-[56%] h-[56%] object-contain translate-y-[4%] pointer-events-none"
          />

          {/* Các phụ kiện đang đeo (kéo thả & xoay trực tiếp trong đĩa) */}
          {equipped.map((item) => {
            const isSelected = selectedAccId === item.asset.id;
            return (
              <div
                key={item.asset.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedAccId(item.asset.id);
                  dragRef.current = {
                    kind: 'move',
                    id: item.asset.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startX: item.x,
                    startY: item.y,
                  };
                }}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: `${item.widthPct}%`,
                  transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                }}
                className={`absolute cursor-grab active:cursor-grabbing ${
                  isSelected ? 'ring-1.5 ring-[#65B2D6] rounded bg-white/25 z-20' : 'z-10'
                }`}
              >
                {isSelected && (
                  <>
                    <button
                      type="button"
                      aria-label="Kéo để xoay góc phụ kiện"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const stage = stageRef.current;
                        if (!stage) return;
                        const rect = stage.getBoundingClientRect();
                        dragRef.current = {
                          kind: 'rotate',
                          id: item.asset.id,
                          centerX: rect.left + (item.x / 100) * rect.width,
                          centerY: rect.top + (item.y / 100) * rect.height,
                        };
                      }}
                      className="absolute -top-5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border border-[#65B2D6] shadow-xs flex items-center justify-center cursor-grab active:cursor-grabbing"
                    >
                      <RotateCw className="w-2.5 h-2.5 text-[#65B2D6]" />
                    </button>
                    <span className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 w-px h-1.5 bg-[#65B2D6]" />
                  </>
                )}
                <img
                  src={item.asset.src}
                  alt={item.asset.label}
                  draggable={false}
                  className="w-full h-auto block pointer-events-none"
                />
              </div>
            );
          })}
        </div>

        {/* Thanh tinh chỉnh cỡ & góc độ phụ kiện đang chọn */}
        {selectedAcc ? (
          <div className="mt-2.5 w-full bg-white/95 border border-[#D4E6EC] rounded-2xl px-3 py-2 text-[11px] text-[#433A33] shadow-2xs space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-semibold text-[#2F6A85] truncate max-w-[100px]">
                {selectedAcc.asset.label}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Thu nhỏ phụ kiện"
                  onClick={() =>
                    setEquipped((prev) =>
                      prev.map((e) =>
                        e.asset.id === selectedAcc.asset.id
                          ? { ...e, widthPct: Math.max(18, e.widthPct - 5) }
                          : e
                      )
                    )
                  }
                  className="p-1 rounded-full hover:bg-[#DCECEE] cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-[10px] text-[#84786E]">Cỡ</span>
                <button
                  type="button"
                  title="Phóng to phụ kiện"
                  onClick={() =>
                    setEquipped((prev) =>
                      prev.map((e) =>
                        e.asset.id === selectedAcc.asset.id
                          ? { ...e, widthPct: Math.min(82, e.widthPct + 5) }
                          : e
                      )
                    )
                  }
                  className="p-1 rounded-full hover:bg-[#DCECEE] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>

                <span className="w-px h-3.5 bg-[#E6DCD3] mx-0.5" />

                <button
                  type="button"
                  title="Tháo phụ kiện này"
                  onClick={() => toggleAccessory(selectedAcc.asset)}
                  className="p-1 rounded-full text-[#C45E5E] hover:bg-[#FCEAEA] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Xoay trái 5°"
                onClick={() =>
                  setEquipped((prev) =>
                    prev.map((e) =>
                      e.asset.id === selectedAcc.asset.id
                        ? { ...e, rotation: Math.max(-180, e.rotation - 5) }
                        : e
                    )
                  )
                }
                className="p-1 rounded-full hover:bg-[#DCECEE] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>

              <input
                type="range"
                aria-label="Chỉnh góc độ phụ kiện"
                min={-180}
                max={180}
                step={1}
                value={selectedAcc.rotation}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  setEquipped((prev) =>
                    prev.map((item) =>
                      item.asset.id === selectedAcc.asset.id
                        ? { ...item, rotation: deg }
                        : item
                    )
                  );
                }}
                className="flex-1 accent-[#65B2D6] h-1.5 cursor-pointer"
              />

              <button
                type="button"
                title="Xoay phải 5°"
                onClick={() =>
                  setEquipped((prev) =>
                    prev.map((e) =>
                      e.asset.id === selectedAcc.asset.id
                        ? { ...e, rotation: Math.min(180, e.rotation + 5) }
                        : e
                    )
                  )
                }
                className="p-1 rounded-full hover:bg-[#DCECEE] cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
              </button>

              <button
                type="button"
                title="Đưa góc về 0°"
                onClick={() =>
                  setEquipped((prev) =>
                    prev.map((e) =>
                      e.asset.id === selectedAcc.asset.id ? { ...e, rotation: 0 } : e
                    )
                  )
                }
                className="min-w-[34px] text-right tabular-nums font-medium text-[#2F6A85] hover:underline cursor-pointer"
              >
                {selectedAcc.rotation}°
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 font-handwriting text-sm text-[#4F7584] text-center">
            {equipped.length > 0
              ? isMobileLayout
                ? 'Kéo phụ kiện để căn chỉnh · Chạm 2 lần vào đĩa để đưa lên trang'
                : 'Kéo phụ kiện trên đĩa để căn cho vừa mắt nhé'
              : isMobileLayout
                ? 'Chọn mũ/kính bên dưới · Chạm 2 lần vào đĩa để đưa lên trang'
                : 'Chọn mũ hoặc kính bên dưới để phối đồ'}
          </p>
        )}
      </div>

      {/* 1. Chọn nhân vật nền */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#84786E]">
            1. Chọn nhân vật nền
          </p>
          {equipped.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEquipped([]);
                setSelectedAccId(null);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-[#84786E] hover:text-[#433A33] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Đặt lại
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {MASCOT_ASSETS.map((item) => {
            const active = selectedMascot.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedMascot(item)}
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <div
                  className={`w-16 h-16 rounded-full bg-gradient-to-b from-white to-[#EDF3F5] border-2 flex items-center justify-center p-2 shadow-xs transition-all ${
                    active
                      ? 'border-[#65B2D6] ring-2 ring-[#65B2D6]/25 scale-105'
                      : 'border-[#E2D9D0] group-hover:border-[#65B2D6]/60'
                  }`}
                >
                  <img
                    src={item.src}
                    alt={item.label}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span
                  className={`text-[11px] ${
                    active ? 'font-semibold text-[#2F6A85]' : 'text-[#6E6259]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Chọn phụ kiện (mũ & kính trong suốt) */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#84786E] mb-2">
          2. Chọn phụ kiện (Nhấn để đeo &amp; kéo chỉnh trong đĩa)
        </p>

        <div className="grid grid-cols-3 gap-2">
          {ACCESSORY_ASSETS.map((acc) => {
            const active = equipped.some((e) => e.asset.id === acc.id);
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => toggleAccessory(acc)}
                className={`relative flex flex-col items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#DCECEE]/70 border-[#65B2D6] ring-1 ring-[#65B2D6]/30'
                    : 'bg-white border-[#DDD6CF] hover:border-[#65B2D6]'
                }`}
              >
                {active && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#65B2D6] text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <img
                  src={acc.src}
                  alt={acc.label}
                  className="w-12 h-10 object-contain"
                />
                <span className="mt-1 text-[10.5px] text-[#6E6259] truncate w-full text-center">
                  {acc.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Nút đưa nhân vật đã phối đồ vào trang giấy 3:4 */}
      <button
        type="button"
        disabled={isComposing}
        onClick={() => void handlePlaceOnPage()}
        className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] disabled:opacity-60 text-white font-medium text-sm py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Sparkles className="w-4 h-4" />
        {isComposing ? 'Đang tạo nhân vật...' : 'Đưa vào trang giấy'}
      </button>
    </div>
  );
};
