import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Move,
  Pencil,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { FONT_OPTIONS, INK_COLORS, PAPER_STYLES } from '../data/catalog';
import type {
  AssetCatalogItem,
  CanvasItem,
  EditorMode,
  FontChoiceId,
  InkColorOption,
  ScrapbookPage,
  TextCanvasItem,
} from '../types/editor';

interface ScrapbookCanvasProps {
  page: ScrapbookPage;
  pageNumber: number;
  mode: EditorMode;
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateItem: (id: string, patch: Partial<CanvasItem>, commitHistory?: boolean) => void;
  onDeleteItem: (id: string) => void;
  onReorderItem: (id: string, direction: 'up' | 'down') => void;
  onDropCatalogAsset: (asset: AssetCatalogItem, xPct: number, yPct: number) => void;
}

type InteractionState =
  | {
      kind: 'drag';
      id: string;
      startClientX: number;
      startClientY: number;
      startX: number;
      startY: number;
    }
  | {
      kind: 'resize';
      id: string;
      centerX: number;
      centerY: number;
      startDist: number;
      startWidthPct: number;
      startFontSize?: number;
    }
  | {
      kind: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
    };

function getFontFamily(fontId: TextCanvasItem['font']): string {
  return FONT_OPTIONS.find((f) => f.id === fontId)?.fontFamily ?? '"Mali", "Patrick Hand", cursive';
}

const SHORT_FONT_LABELS: Record<FontChoiceId, string> = {
  caveat: 'Mali',
  dancing: 'Dancing',
  patrick: 'Patrick',
  lora: 'Lora',
  sans: 'Hiện đại',
};

const TOOLBAR_TEXT_COLORS: InkColorOption[] = [
  ...INK_COLORS,
  { id: 'deep-ocean', label: 'Xanh biển đậm', hex: '#2F6A85' },
  { id: 'mauve', label: 'Hồng mận dịu', hex: '#9C6F71' },
  { id: 'taupe', label: 'Nâu khói nhẹ', hex: '#84786E' },
  { id: 'charcoal', label: 'Đen than', hex: '#2A2521' },
  { id: 'white', label: 'Trắng tinh', hex: '#FFFFFF' },
];

const QUICK_FONT_SIZES = [14, 18, 24, 32, 44];

function normalizeHexColor(color: string): string {
  const clean = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(clean)) return clean;
  if (/^#[0-9a-f]{3}$/i.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#433A33';
}

export const ScrapbookCanvas: React.FC<ScrapbookCanvasProps> = ({
  page,
  pageNumber,
  mode,
  zoom,
  selectedId,
  onSelect,
  onUpdateItem,
  onDeleteItem,
  onReorderItem,
  onDropCatalogAsset,
}) => {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const interactionRef = useRef<InteractionState | null>(null);
  const pendingStyleCommitIdRef = useRef<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activeTextPopover, setActiveTextPopover] = useState<'font' | 'size' | 'color' | null>(
    null
  );
  const [isDragOver, setIsDragOver] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(460);

  const commitPendingStyle = React.useCallback(() => {
    const pendingId = pendingStyleCommitIdRef.current;
    if (pendingId) {
      pendingStyleCommitIdRef.current = null;
      onUpdateItem(pendingId, {}, true);
    }
  }, [onUpdateItem]);

  const toggleTextPopover = (next: 'font' | 'size' | 'color') => {
    commitPendingStyle();
    setActiveTextPopover((cur) => (cur === next ? null : next));
  };

  useEffect(() => {
    const el = pageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setCanvasWidth(w);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const textScale = canvasWidth / 460;

  const isEditMode = mode === 'edit';
  const paperClass =
    PAPER_STYLES.find((p) => p.id === page.paperStyle)?.swatchClass ?? 'paper-cream';

  const selectedItem = isEditMode
    ? page.items.find((item) => item.id === selectedId) ?? null
    : null;

  // Khi chuyển sang Xem trước hoặc đổi phần tử chọn thì đóng popup chỉnh chữ
  useEffect(() => {
    if (!isEditMode) {
      commitPendingStyle();
      setEditingTextId(null);
      setActiveTextPopover(null);
    }
  }, [isEditMode, commitPendingStyle]);

  useEffect(() => {
    commitPendingStyle();
    setActiveTextPopover(null);
  }, [selectedId, commitPendingStyle]);

  useEffect(() => {
    if (!activeTextPopover) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        commitPendingStyle();
        setActiveTextPopover(null);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [activeTextPopover, commitPendingStyle]);

  // Xử lý kéo thả / phóng to thu nhỏ / xoay góc bằng Pointer Events (chuột + cảm ứng)
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const active = interactionRef.current;
      const container = pageRef.current;
      if (!active || !container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (active.kind === 'drag') {
        const dxPct = ((e.clientX - active.startClientX) / rect.width) * 100;
        const dyPct = ((e.clientY - active.startClientY) / rect.height) * 100;
        const nextX = Math.max(4, Math.min(96, active.startX + dxPct));
        const nextY = Math.max(4, Math.min(96, active.startY + dyPct));
        onUpdateItem(active.id, { x: nextX, y: nextY }, false);
      } else if (active.kind === 'resize') {
        const dist = Math.hypot(e.clientX - active.centerX, e.clientY - active.centerY);
        const ratio = Math.max(0.35, dist / Math.max(12, active.startDist));
        const nextWidthPct = Math.max(8, Math.min(92, active.startWidthPct * ratio));
        if (active.startFontSize !== undefined) {
          const nextFontSize = Math.round(
            Math.max(10, Math.min(72, active.startFontSize * ratio))
          );
          onUpdateItem(
            active.id,
            { widthPct: nextWidthPct, fontSize: nextFontSize } as Partial<CanvasItem>,
            false
          );
        } else {
          onUpdateItem(active.id, { widthPct: nextWidthPct }, false);
        }
      } else if (active.kind === 'rotate') {
        const angleRad = Math.atan2(e.clientY - active.centerY, e.clientX - active.centerX);
        let angleDeg = Math.round((angleRad * 180) / Math.PI + 90);
        if (angleDeg > 180) angleDeg -= 360;
        if (angleDeg < -180) angleDeg += 360;
        // Hít nhẹ về 0° khi gần thẳng
        if (Math.abs(angleDeg) <= 3) angleDeg = 0;
        onUpdateItem(active.id, { rotation: angleDeg }, false);
      }
    };

    const handlePointerUp = () => {
      if (interactionRef.current) {
        const { id } = interactionRef.current;
        interactionRef.current = null;
        // Chốt lịch sử Undo/Redo sau khi thả tay
        onUpdateItem(id, {}, true);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [onUpdateItem]);

  // Phím tắt xóa item hoặc thoát sửa chữ
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isEditMode || !selectedId) return;
      if (editingTextId) {
        if (e.key === 'Escape') {
          setEditingTextId(null);
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDeleteItem(selectedId);
      } else if (e.key === 'Escape') {
        if (activeTextPopover) {
          commitPendingStyle();
          setActiveTextPopover(null);
        } else {
          onSelect(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isEditMode,
    selectedId,
    editingTextId,
    activeTextPopover,
    commitPendingStyle,
    onDeleteItem,
    onSelect,
  ]);

  const startDrag = (e: React.PointerEvent, item: CanvasItem) => {
    if (!isEditMode || editingTextId === item.id) return;
    e.stopPropagation();
    onSelect(item.id);
    interactionRef.current = {
      kind: 'drag',
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: item.x,
      startY: item.y,
    };
  };

  const startResize = (e: React.PointerEvent, item: CanvasItem) => {
    if (!isEditMode || !pageRef.current) return;
    e.stopPropagation();
    const rect = pageRef.current.getBoundingClientRect();
    const centerX = rect.left + (item.x / 100) * rect.width;
    const centerY = rect.top + (item.y / 100) * rect.height;
    const startDist = Math.hypot(e.clientX - centerX, e.clientY - centerY);
    interactionRef.current = {
      kind: 'resize',
      id: item.id,
      centerX,
      centerY,
      startDist,
      startWidthPct: item.widthPct,
      startFontSize: item.type === 'text' ? item.fontSize : undefined,
    };
  };

  const startRotate = (e: React.PointerEvent, item: CanvasItem) => {
    if (!isEditMode || !pageRef.current) return;
    e.stopPropagation();
    const rect = pageRef.current.getBoundingClientRect();
    const centerX = rect.left + (item.x / 100) * rect.width;
    const centerY = rect.top + (item.y / 100) * rect.height;
    interactionRef.current = {
      kind: 'rotate',
      id: item.id,
      centerX,
      centerY,
    };
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!isEditMode || !pageRef.current) return;
    const raw = e.dataTransfer.getData('application/x-keepsake-asset');
    if (!raw) return;
    try {
      const asset = JSON.parse(raw) as AssetCatalogItem;
      const rect = pageRef.current.getBoundingClientRect();
      const xPct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
      onDropCatalogAsset(asset, xPct, yPct);
    } catch {
      // Bỏ qua dữ liệu kéo thả không hợp lệ
    }
  };

  const sortedItems = [...page.items].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="relative flex flex-col items-center">
      {/* Thanh công cụ nổi cho phần tử đang chọn (Desktop + Mobile) */}
      {isEditMode && (
        <div
          ref={toolbarRef}
          className="relative z-40 mb-2.5 min-h-9 flex items-center justify-center max-w-full"
        >
          {selectedItem ? (
            <>
              <div className="inline-flex flex-wrap items-center justify-center gap-0.5 sm:gap-1 rounded-2xl sm:rounded-full bg-white/95 backdrop-blur px-2 sm:px-2.5 py-1 shadow-sm border border-[#E6DCD3] text-xs text-[#433A33] max-w-[94vw]">
                <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 text-[#84786E] font-medium">
                  <Move className="w-3.5 h-3.5" />
                  Kéo
                </span>
                <span className="hidden md:inline-block w-px h-4 bg-[#EAE0D7]" />

                {selectedItem.type === 'text' && (
                  <>
                    {/* Đổi font chữ */}
                    <button
                      type="button"
                      onClick={() => toggleTextPopover('font')}
                      title="Đổi kiểu chữ viết tay"
                      style={{ fontFamily: getFontFamily(selectedItem.font) }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full transition-colors cursor-pointer ${
                        activeTextPopover === 'font'
                          ? 'bg-[#DCECEE] text-[#2F6A85] font-semibold'
                          : 'hover:bg-[#DCECEE]/60 text-[#433A33]'
                      }`}
                    >
                      <span className="text-[13px] leading-none">
                        {SHORT_FONT_LABELS[selectedItem.font]}
                      </span>
                      <ChevronDown className="w-3 h-3 text-[#84786E]" />
                    </button>

                    <span className="w-px h-4 bg-[#EAE0D7]" />

                    {/* Giảm / Tăng cỡ chữ */}
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItem(selectedItem.id, {
                            fontSize: Math.max(10, selectedItem.fontSize - 2),
                          })
                        }
                        title="Giảm cỡ chữ (A-)"
                        className="px-1.5 py-1 rounded-full hover:bg-[#DCECEE]/60 font-semibold text-[11px] text-[#433A33] cursor-pointer"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTextPopover('size')}
                        title="Chỉnh nhanh cỡ chữ"
                        className={`px-1.5 py-0.5 rounded-full tabular-nums text-[11px] font-medium transition-colors cursor-pointer ${
                          activeTextPopover === 'size'
                            ? 'bg-[#DCECEE] text-[#2F6A85]'
                            : 'hover:bg-[#F2E4D9]/80 text-[#6E6259]'
                        }`}
                      >
                        {selectedItem.fontSize}px
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItem(selectedItem.id, {
                            fontSize: Math.min(72, selectedItem.fontSize + 2),
                          })
                        }
                        title="Tăng cỡ chữ (A+)"
                        className="px-1.5 py-1 rounded-full hover:bg-[#DCECEE]/60 font-semibold text-[11px] text-[#433A33] cursor-pointer"
                      >
                        A+
                      </button>
                    </div>

                    <span className="w-px h-4 bg-[#EAE0D7]" />

                    {/* Đổi màu chữ */}
                    <button
                      type="button"
                      onClick={() => toggleTextPopover('color')}
                      title="Đổi màu sắc chữ"
                      className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-full transition-colors cursor-pointer ${
                        activeTextPopover === 'color'
                          ? 'bg-[#DCECEE] text-[#2F6A85]'
                          : 'hover:bg-[#DCECEE]/60'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: selectedItem.color }}
                        className="w-3.5 h-3.5 rounded-full border border-[#433A33]/25 shadow-2xs shrink-0"
                      />
                      <span className="hidden md:inline text-[11px] font-medium text-[#6E6259]">
                        Màu
                      </span>
                    </button>

                    <span className="w-px h-4 bg-[#EAE0D7]" />

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTextPopover(null);
                        setEditingTextId(selectedItem.id);
                      }}
                      title="Sửa nội dung chữ"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-[#DCECEE]/60 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#65B2D6]" />
                      <span className="hidden sm:inline">Sửa chữ</span>
                    </button>

                    <span className="w-px h-4 bg-[#EAE0D7]" />
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateItem(selectedItem.id, {
                      rotation: (selectedItem.rotation + 15) % 360,
                    })
                  }
                  title="Xoay thêm 15°"
                  className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-full hover:bg-[#DCECEE]/60 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#433A33]" />
                  <span className="tabular-nums font-medium">{selectedItem.rotation}°</span>
                </button>

                <span className="w-px h-4 bg-[#EAE0D7]" />
                <button
                  type="button"
                  onClick={() => onReorderItem(selectedItem.id, 'up')}
                  title="Đưa lên lớp trên"
                  className="p-1.5 rounded-full hover:bg-[#DCECEE]/60 transition-colors cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onReorderItem(selectedItem.id, 'down')}
                  title="Đưa xuống lớp dưới"
                  className="p-1.5 rounded-full hover:bg-[#DCECEE]/60 transition-colors cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                <span className="w-px h-4 bg-[#EAE0D7]" />
                <button
                  type="button"
                  onClick={() => onDeleteItem(selectedItem.id)}
                  title="Xóa khỏi trang"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[#C45E5E] hover:bg-[#FCEAEA] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline font-medium">Xóa</span>
                </button>
              </div>

              {/* Popover gọn mở ngay dưới thanh công cụ cho chữ */}
              {selectedItem.type === 'text' && activeTextPopover === 'font' && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-64 bg-[#FAF6F2] rounded-2xl border border-[#E5D9CE] shadow-[0_12px_30px_rgba(67,58,51,0.16)] p-1.5 z-50">
                  <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#84786E]">
                    Chọn kiểu chữ
                  </p>
                  <div className="space-y-0.5">
                    {FONT_OPTIONS.map((font) => {
                      const active = selectedItem.font === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          onClick={() => {
                            onUpdateItem(selectedItem.id, { font: font.id });
                            setActiveTextPopover(null);
                          }}
                          style={{ fontFamily: font.fontFamily }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-[15px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#DCECEE] text-[#2F6A85] font-semibold'
                              : 'text-[#433A33] hover:bg-[#F2E4D9]/70'
                          }`}
                        >
                          <span className="truncate">{font.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#2F6A85] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedItem.type === 'text' && activeTextPopover === 'size' && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-64 bg-[#FAF6F2] rounded-2xl border border-[#E5D9CE] shadow-[0_12px_30px_rgba(67,58,51,0.16)] p-3 z-50 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#433A33]">Cỡ chữ</span>
                    <span className="tabular-nums font-semibold text-[#2F6A85]">
                      {selectedItem.fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Thanh trượt cỡ chữ"
                    min={10}
                    max={72}
                    step={1}
                    value={selectedItem.fontSize}
                    onChange={(e) => {
                      pendingStyleCommitIdRef.current = selectedItem.id;
                      onUpdateItem(
                        selectedItem.id,
                        { fontSize: Number(e.target.value) },
                        false
                      );
                    }}
                    onPointerUp={commitPendingStyle}
                    onKeyUp={commitPendingStyle}
                    onBlur={commitPendingStyle}
                    className="w-full accent-[#65B2D6] cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-1">
                    {QUICK_FONT_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateItem(selectedItem.id, { fontSize: sz })}
                        className={`flex-1 py-1 rounded-lg text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                          selectedItem.fontSize === sz
                            ? 'bg-[#65B2D6] text-white'
                            : 'bg-white border border-[#E5D9CE] text-[#6E6259] hover:bg-[#DCECEE]/50'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedItem.type === 'text' && activeTextPopover === 'color' && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-60 bg-[#FAF6F2] rounded-2xl border border-[#E5D9CE] shadow-[0_12px_30px_rgba(67,58,51,0.16)] p-3 z-50 space-y-2.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#84786E]">
                    Màu sắc chữ
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {TOOLBAR_TEXT_COLORS.map((c) => {
                      const active = selectedItem.color.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.id}
                          type="button"
                          title={c.label}
                          onClick={() => onUpdateItem(selectedItem.id, { color: c.hex })}
                          style={{ backgroundColor: c.hex }}
                          className={`w-8 h-8 rounded-full border border-[#433A33]/15 transition-transform cursor-pointer flex items-center justify-center ${
                            active
                              ? 'scale-110 ring-2 ring-[#65B2D6] ring-offset-2 ring-offset-[#FAF6F2]'
                              : 'hover:scale-105'
                          }`}
                        >
                          {active && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                c.hex.toUpperCase() === '#FFFFFF' ? 'text-[#433A33]' : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <label className="pt-2 border-t border-[#E8DDD3] flex items-center justify-between gap-2 text-xs text-[#433A33] cursor-pointer">
                    <span className="font-medium">Chọn màu tự do</span>
                    <span className="inline-flex items-center gap-1.5 bg-white border border-[#E2D6CA] rounded-lg px-2 py-1">
                      <input
                        type="color"
                        aria-label="Chọn màu chữ tự do"
                        value={normalizeHexColor(selectedItem.color)}
                        onChange={(e) => {
                          pendingStyleCommitIdRef.current = selectedItem.id;
                          onUpdateItem(selectedItem.id, { color: e.target.value }, false);
                        }}
                        onBlur={commitPendingStyle}
                        className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
                      />
                      <span className="text-[10.5px] font-mono text-[#6E6259] uppercase">
                        {normalizeHexColor(selectedItem.color)}
                      </span>
                    </span>
                  </label>
                </div>
              )}
            </>
          ) : (
            <span className="text-[11px] sm:text-xs text-[#6E7D82] bg-white/60 px-3 py-1 rounded-full border border-white/80">
              Chọn một mục trên trang để kéo, phóng to/thu nhỏ, xoay hoặc xóa
            </span>
          )}
        </div>
      )}

      {/* Khung trang giấy lưu bút tỷ lệ chuẩn 3:4 */}
      <div
        style={{
          transform: `scale(${zoom / 100})`,
          transformOrigin: 'top center',
        }}
        className="transition-transform duration-150"
      >
        <div
          ref={pageRef}
          onPointerDown={() => {
            if (!isEditMode) return;
            onSelect(null);
            setEditingTextId(null);
          }}
          onDragOver={(e) => {
            if (!isEditMode) return;
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`relative w-[248px] sm:w-[310px] lg:w-[365px] xl:w-[395px] aspect-[3/4] ${paperClass} shadow-[0_14px_38px_rgba(67,58,51,0.14)] rounded-[3px] overflow-hidden select-none touch-none transition-shadow ${
            isDragOver ? 'ring-3 ring-[#65B2D6] ring-offset-2 ring-offset-[#DCECEE]' : ''
          }`}
        >
          {/* Gáy sổ nhẹ bên mép trái */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-[#433A33]/[0.07] to-transparent z-30"
          />

          {/* Gợi ý nhẹ khi trang giấy trắng còn trống */}
          {isEditMode && sortedItems.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
              <p className="font-handwriting text-2xl sm:text-3xl text-[#B5AAA0]">
                Trang giấy trắng sẵn sàng
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#A59A90] max-w-[230px]">
                Thêm chữ viết tay, phối đồ cho nhân vật, dán sticker hoặc tải ảnh kỷ niệm lên đây nhé
              </p>
            </div>
          )}

          {/* Các phần tử trên trang giấy */}
          {sortedItems.map((item) => {
            const isSelected = isEditMode && selectedId === item.id;
            const isEditing = isEditMode && editingTextId === item.id;

            return (
              <div
                key={item.id}
                onPointerDown={(e) => startDrag(e, item)}
                onDoubleClick={(e) => {
                  if (!isEditMode) return;
                  if (item.type === 'text') {
                    e.stopPropagation();
                    onSelect(item.id);
                    setEditingTextId(item.id);
                  }
                }}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: `${item.widthPct}%`,
                  zIndex: item.zIndex,
                  transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                }}
                className={`group absolute ${
                  isEditMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                }`}
              >
                {/* Viền chọn + 4 góc resize + núm xoay */}
                {isSelected && (
                  <>
                    <div className="pointer-events-none absolute -inset-1.5 border-[1.5px] border-[#65B2D6] rounded-sm" />

                    {/* Núm xoay phía trên */}
                    <button
                      type="button"
                      aria-label="Xoay góc"
                      onPointerDown={(e) => startRotate(e, item)}
                      className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[1.5px] border-[#65B2D6] shadow-sm flex items-center justify-center cursor-grab active:cursor-grabbing z-40"
                    >
                      <RotateCw className="w-2.5 h-2.5 text-[#65B2D6]" />
                    </button>
                    <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-[1.5px] h-2 bg-[#65B2D6]" />

                    {/* 4 góc phóng to / thu nhỏ */}
                    {(
                      [
                        { key: 'nw', pos: '-top-2.5 -left-2.5 cursor-nwse-resize' },
                        { key: 'ne', pos: '-top-2.5 -right-2.5 cursor-nesw-resize' },
                        { key: 'sw', pos: '-bottom-2.5 -left-2.5 cursor-nesw-resize' },
                        { key: 'se', pos: '-bottom-2.5 -right-2.5 cursor-nwse-resize' },
                      ] as const
                    ).map((corner) => (
                      <span
                        key={corner.key}
                        onPointerDown={(e) => startResize(e, item)}
                        className={`absolute ${corner.pos} w-3 h-3 rounded-full bg-white border-2 border-[#65B2D6] shadow-xs z-40`}
                      />
                    ))}
                  </>
                )}

                {/* Nội dung theo loại item */}
                {item.type === 'text' && (
                  <div
                    style={{
                      fontFamily: getFontFamily(item.font),
                      fontSize: `${item.fontSize * textScale}px`,
                      color: item.color,
                      textAlign: item.align ?? 'center',
                      lineHeight:
                        item.font === 'caveat' || item.font === 'dancing' || item.font === 'patrick'
                          ? 1.25
                          : 1.35,
                    }}
                    className="w-full whitespace-pre-wrap break-words px-1 py-0.5"
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        rows={Math.max(1, item.text.split('\n').length)}
                        value={item.text}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateItem(item.id, { text: e.target.value }, false)
                        }
                        onBlur={() => {
                          onUpdateItem(item.id, {}, true);
                          setEditingTextId(null);
                        }}
                        style={{
                          fontFamily: getFontFamily(item.font),
                          fontSize: `${item.fontSize * textScale}px`,
                          color: item.color,
                          textAlign: item.align ?? 'center',
                          lineHeight:
                        item.font === 'caveat' || item.font === 'dancing' || item.font === 'patrick'
                          ? 1.25
                          : 1.35,
                        }}
                        className="w-full bg-white/75 rounded px-1 py-0.5 outline-none ring-1 ring-[#65B2D6] resize-none"
                      />
                    ) : (
                      item.text || 'Nhấp đúp để viết...'
                    )}
                  </div>
                )}

                {item.type === 'asset' && (
                  <img
                    src={item.src}
                    alt={item.label}
                    draggable={false}
                    className="w-full h-auto block pointer-events-none"
                  />
                )}

                {item.type === 'photo' && (
                  <div className="relative">
                    {/* Băng keo washi trang trí */}
                    {item.frameStyle !== 'rounded' && (
                      <div
                        style={{ backgroundColor: item.tapeColor ?? '#B8D8E6' }}
                        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 opacity-85 rotate-[-2deg] shadow-2xs z-10"
                      />
                    )}
                    {item.frameStyle === 'washi' && (
                      <div
                        style={{ backgroundColor: item.tapeColor ?? '#E8C5BA' }}
                        className="pointer-events-none absolute -bottom-2 right-2 w-10 h-3.5 opacity-85 rotate-[-14deg] shadow-2xs z-10"
                      />
                    )}

                    <div
                      className={`bg-white shadow-[0_6px_18px_rgba(67,58,51,0.12)] ${
                        item.frameStyle === 'polaroid'
                          ? 'p-2 pb-4 border border-[#DCECEE]'
                          : item.frameStyle === 'washi'
                            ? 'p-2 pb-4'
                            : 'p-1.5 rounded-2xl'
                      }`}
                    >
                      <img
                        src={item.src}
                        alt={item.caption || 'Ảnh kỷ niệm'}
                        draggable={false}
                        className={`w-full aspect-[4/3] object-cover block pointer-events-none ${
                          item.frameStyle === 'rounded' ? 'rounded-xl' : 'rounded-[1px]'
                        }`}
                      />
                      {item.caption && item.frameStyle !== 'rounded' && (
                        <p className="mt-1.5 text-center font-handwriting text-[13px] sm:text-[15px] text-[#433A33] leading-tight">
                          {item.caption}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Số trang ở góc dưới bên phải */}
          <div className="pointer-events-none absolute bottom-3 right-4 font-[Lora] text-xs text-[#84786E]/80 tracking-wider">
            {String(pageNumber).padStart(2, '0')}
          </div>
        </div>
      </div>
    </div>
  );
};
