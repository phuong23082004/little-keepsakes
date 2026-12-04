import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Flower2,
  ImagePlus,
  Minus,
  PencilLine,
  Plus,
  Sparkles,
  Sticker,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  FLOWER_ASSETS,
  FONT_OPTIONS,
  INK_COLORS,
  PAPER_STYLES,
  STICKER_ASSETS,
} from '../data/catalog';
import { useDoubleTap } from '../hooks/useDoubleTap';
import type {
  AssetCatalogItem,
  EditorTabId,
  FontChoiceId,
  PaperStyleId,
  PhotoFrameStyle,
} from '../types/editor';
import { DoodlePad } from './DoodlePad';
import { MascotStudio } from './MascotStudio';

interface ToolPanelProps {
  activeTab: EditorTabId;
  onChangeTab: (tab: EditorTabId) => void;
  paperStyle: PaperStyleId;
  onChangePaperStyle: (style: PaperStyleId) => void;
  onAddText: (payload: {
    text: string;
    font: FontChoiceId;
    fontSize: number;
    color: string;
  }) => void;
  onAddAsset: (asset: AssetCatalogItem) => void;
  customStickers: AssetCatalogItem[];
  onSaveCustomSticker: (sticker: AssetCatalogItem) => void;
  onAddPhoto: (payload: {
    src: string;
    caption: string;
    frameStyle: PhotoFrameStyle;
  }) => void;
  onNotify: (msg: string) => void;
  isMobileLayout?: boolean;
}

const TABS: {
  id: EditorTabId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'paper-text', label: 'Giấy & Chữ', icon: PencilLine },
  { id: 'mascots', label: 'Bộ 3 Nhân Vật & Phụ Kiện', icon: Sparkles },
  { id: 'stickers', label: 'Sticker & Vẽ Tay', icon: Sticker },
  { id: 'photos', label: 'Tải Ảnh Kỷ Niệm', icon: ImagePlus },
];

export const ToolPanel: React.FC<ToolPanelProps> = ({
  activeTab,
  onChangeTab,
  paperStyle,
  onChangePaperStyle,
  onAddText,
  onAddAsset,
  customStickers,
  onSaveCustomSticker,
  onAddPhoto,
  onNotify,
  isMobileLayout = false,
}) => {
  const [showAllPapers, setShowAllPapers] = useState(false);
  const [selectedFont, setSelectedFont] = useState<FontChoiceId>('caveat');
  const [fontSize, setFontSize] = useState<number>(28);
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [noteInput, setNoteInput] = useState<string>('');

  const [selectedStickerGroup, setSelectedStickerGroup] = useState<
    'stickers' | 'flowers' | 'custom'
  >('stickers');
  const [pendingDoubleTapId, setPendingDoubleTapId] = useState<string | null>(null);

  const [frameStyle, setFrameStyle] = useState<PhotoFrameStyle>('polaroid');
  const [photoCaption, setPhotoCaption] = useState<string>('');
  const [stagedPhotoUrl, setStagedPhotoUrl] = useState<string | null>(null);
  const [stagedPhotoName, setStagedPhotoName] = useState<string>('');
  const [isPhotoDragOver, setIsPhotoDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const triggerDoubleTapAsset = useDoubleTap<AssetCatalogItem>((asset) => {
    setPendingDoubleTapId(null);
    onAddAsset(asset);
  });

  const handleAssetTap = (asset: AssetCatalogItem) => {
    const fired = triggerDoubleTapAsset(asset.id, asset);
    if (!fired) {
      setPendingDoubleTapId(asset.id);
    }
  };

  const handleDragStartAsset = (e: React.DragEvent, asset: AssetCatalogItem) => {
    e.dataTransfer.setData('application/x-keepsake-asset', JSON.stringify(asset));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleAddTextClick = () => {
    const clean = noteInput.trim();
    onAddText({
      text: clean || 'Ghi chú nhỏ của bạn...',
      font: selectedFont,
      fontSize,
      color: inkColor,
    });
    setNoteInput('');
  };

  const compressImageIfNeeded = (
    probe: HTMLImageElement,
    originalDataUrl: string,
    file: File
  ): string => {
    const maxDim = 1400;
    const w = probe.naturalWidth;
    const h = probe.naturalHeight;
    const needsResize = w > maxDim || h > maxDim || file.size > 900 * 1024;
    if (!needsResize) return originalDataUrl;

    const scale = Math.min(1, maxDim / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return originalDataUrl;
    ctx.drawImage(probe, 0, 0, targetW, targetH);

    const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
    return keepAlpha
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.88);
  };

  const processSelectedFile = (file: File) => {
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      onNotify('Ảnh vượt quá giới hạn 10 MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }
    const isHeic =
      /\.heic$/i.test(file.name) ||
      /\.heif$/i.test(file.name) ||
      file.type === 'image/heic' ||
      file.type === 'image/heif';

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      // Kiểm tra trình duyệt có giải mã được ảnh (đặc biệt với HEIC)
      const probe = new Image();
      probe.onload = () => {
        setStagedPhotoUrl(compressImageIfNeeded(probe, dataUrl, file));
        setStagedPhotoName(file.name);
      };
      probe.onerror = () => {
        if (isHeic) {
          onNotify(
            'Trình duyệt hiện tại chưa hỗ trợ hiển thị trực tiếp ảnh HEIC. Hãy chọn JPG/PNG hoặc mở trên Safari.'
          );
        } else {
          onNotify('Không đọc được định dạng ảnh này. Vui lòng chọn ảnh JPG hoặc PNG.');
        }
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
    e.target.value = '';
  };

  const handleAddStagedPhoto = () => {
    if (!stagedPhotoUrl) {
      fileInputRef.current?.click();
      return;
    }
    onAddPhoto({
      src: stagedPhotoUrl,
      caption: photoCaption.trim(),
      frameStyle,
    });
    setStagedPhotoUrl(null);
    setStagedPhotoName('');
    setPhotoCaption('');
  };

  const visiblePapers = showAllPapers
    ? PAPER_STYLES
    : PAPER_STYLES.filter((p) => p.featured);

  const activeStickerList =
    selectedStickerGroup === 'stickers'
      ? STICKER_ASSETS
      : selectedStickerGroup === 'flowers'
        ? FLOWER_ASSETS
        : customStickers;

  return (
    <div className="flex flex-col h-full bg-[#FAF6F2]">
      {/* Tiêu đề cột công cụ (Desktop) */}
      {!isMobileLayout && (
        <div className="px-5 pt-5 pb-3">
          <h1 className="font-[Lora] text-2xl font-medium text-[#433A33] leading-snug">
            Tạo dấu ấn riêng
          </h1>
          <p className="text-xs text-[#84786E] mt-0.5">
            Một chút ngẫu hứng. Trọn vẹn chất riêng.
          </p>
        </div>
      )}

      {/* Thanh 4 tab tiếng Việt */}
      <div
        className={
          isMobileLayout
            ? 'px-3 pt-1 pb-2.5 grid grid-cols-4 gap-1.5 border-b border-[#EFE6DD] shrink-0'
            : 'px-5 pb-4 grid grid-cols-2 gap-2 shrink-0'
        }
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`transition-all cursor-pointer rounded-xl border ${
                isMobileLayout
                  ? 'flex flex-col items-center justify-center gap-1 px-1.5 py-2 text-center'
                  : 'flex items-center gap-2 px-3 py-2.5 text-left'
              } ${
                isActive
                  ? 'bg-[#DCECEE] border-[#B4D8E3] text-[#2F6A85] font-semibold shadow-2xs'
                  : 'bg-[#F3ECE5] border-transparent text-[#6E6259] hover:bg-[#ECE2D8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span
                className={
                  isMobileLayout
                    ? 'text-[10.5px] leading-tight line-clamp-2'
                    : 'text-[11.5px] leading-tight'
                }
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Nội dung từng tab */}
      <div className="flex-1 overflow-y-auto soft-scroll px-4 sm:px-5 pb-6 space-y-5">
        {activeTab === 'paper-text' && (
          <>
            {/* Chọn mẫu giấy */}
            <section className={isMobileLayout ? 'pt-2.5' : ''}>
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-[11px] font-semibold tracking-wider uppercase text-[#84786E]">
                  Mẫu giấy
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAllPapers((v) => !v)}
                  className="text-xs font-medium text-[#65B2D6] hover:text-[#4F9BBF] cursor-pointer"
                >
                  {showAllPapers ? 'Thu gọn' : 'Xem tất cả →'}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {visiblePapers.map((paper) => {
                  const selected = paperStyle === paper.id;
                  return (
                    <button
                      key={paper.id}
                      type="button"
                      onClick={() => onChangePaperStyle(paper.id)}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div
                        className={`relative w-full aspect-[5/4] rounded-xl ${paper.swatchClass} transition-all ${
                          selected
                            ? 'ring-2 ring-[#65B2D6] ring-offset-1 ring-offset-[#FAF6F2]'
                            : 'border border-[#E5D9CE] group-hover:border-[#65B2D6]/60'
                        }`}
                      >
                        {selected && (
                          <span className="absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full bg-[#65B2D6] text-white flex items-center justify-center shadow-2xs">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] ${
                          selected ? 'font-semibold text-[#2F6A85]' : 'text-[#84786E]'
                        }`}
                      >
                        {paper.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Thêm ghi chú & chọn kiểu chữ viết tay */}
            <section className="pt-1 border-t border-[#EDE3DA]">
              <h2 className="text-[11px] font-semibold tracking-wider uppercase text-[#84786E] mt-3 mb-2.5">
                Thêm ghi chú nhỏ
              </h2>

              <div className="grid grid-cols-[1fr_auto] gap-2 mb-2.5">
                <div className="relative">
                  <select
                    aria-label="Chọn kiểu chữ"
                    value={selectedFont}
                    onChange={(e) => setSelectedFont(e.target.value as FontChoiceId)}
                    style={{
                      fontFamily:
                        FONT_OPTIONS.find((f) => f.id === selectedFont)?.fontFamily ??
                        '"Mali", "Patrick Hand", cursive',
                    }}
                    className="w-full appearance-none bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl pl-3 pr-8 py-2 text-base sm:text-[17px] text-[#433A33] outline-none cursor-pointer"
                  >
                    {FONT_OPTIONS.map((font) => (
                      <option
                        key={font.id}
                        value={font.id}
                        style={{ fontFamily: font.fontFamily }}
                      >
                        {font.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none w-4 h-4 text-[#84786E] absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>

                <div className="inline-flex items-center bg-white border border-[#E2D6CA] rounded-xl px-2 py-1 gap-1.5">
                  <span className="text-xs font-medium tabular-nums w-6 text-center text-[#433A33]">
                    {fontSize}
                  </span>
                  <button
                    type="button"
                    aria-label="Giảm cỡ chữ"
                    onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                    className="w-6 h-6 rounded-lg hover:bg-[#F2E4D9] flex items-center justify-center text-[#6E6259] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Tăng cỡ chữ"
                    onClick={() => setFontSize((s) => Math.min(64, s + 2))}
                    className="w-6 h-6 rounded-lg hover:bg-[#F2E4D9] flex items-center justify-center text-[#6E6259] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTextClick();
                }}
                placeholder="Viết vài dòng kỷ niệm tại đây..."
                style={{
                  fontFamily:
                    FONT_OPTIONS.find((f) => f.id === selectedFont)?.fontFamily ??
                    '"Mali", "Patrick Hand", cursive',
                }}
                className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3 py-2 text-lg text-[#433A33] placeholder:text-[#B0A397] outline-none mb-2.5"
              />

              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-[#84786E]">Màu mực</span>
                <div className="flex items-center gap-2">
                  {INK_COLORS.map((c) => {
                    const active = inkColor === c.hex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        title={c.label}
                        onClick={() => setInkColor(c.hex)}
                        style={{ backgroundColor: c.hex }}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          active
                            ? 'ring-2 ring-[#65B2D6] ring-offset-2 ring-offset-[#FAF6F2] scale-110'
                            : 'hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddTextClick}
                className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] text-white font-medium text-sm py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm chữ lên trang
              </button>
            </section>
          </>
        )}

        {activeTab === 'mascots' && (
          <MascotStudio
            onPlaceDressedMascot={(asset) => onAddAsset(asset)}
            isMobileLayout={isMobileLayout}
          />
        )}

        {activeTab === 'stickers' && (
          <section className={isMobileLayout ? 'pt-2.5 space-y-4' : 'space-y-4'}>
            <div>
              <h2 className="font-handwriting text-2xl font-semibold text-[#433A33]">
                Nhỏ xinh nhưng đầy cảm xúc
              </h2>
              <p className="text-xs text-[#84786E]">
                {isMobileLayout
                  ? 'Chạm 2 lần vào sticker hoặc bó hoa để dán lên trang giấy.'
                  : 'Kéo thả hoặc chạm 2 lần vào sticker và bó hoa để dán lên trang.'}
              </p>
            </div>

            <div className="grid grid-cols-3 bg-[#EFE7DF] p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setSelectedStickerGroup('stickers')}
                className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  selectedStickerGroup === 'stickers'
                    ? 'bg-white text-[#433A33] shadow-2xs'
                    : 'text-[#84786E]'
                }`}
              >
                Sticker ({STICKER_ASSETS.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedStickerGroup('flowers')}
                className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                  selectedStickerGroup === 'flowers'
                    ? 'bg-white text-[#433A33] shadow-2xs'
                    : 'text-[#84786E]'
                }`}
              >
                <Flower2 className="w-3 h-3" />
                Hoa ({FLOWER_ASSETS.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedStickerGroup('custom')}
                className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  selectedStickerGroup === 'custom'
                    ? 'bg-white text-[#433A33] shadow-2xs'
                    : 'text-[#84786E]'
                }`}
              >
                Tự vẽ ({customStickers.length})
              </button>
            </div>

            {activeStickerList.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5">
                {activeStickerList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    draggable={!isMobileLayout}
                    onDragStart={(e) => handleDragStartAsset(e, item)}
                    onClick={() => handleAssetTap(item)}
                    className={`group flex flex-col items-center p-2 rounded-2xl bg-[#FBF8F5] border transition-all cursor-pointer ${
                      pendingDoubleTapId === item.id
                        ? 'border-[#65B2D6] ring-2 ring-[#65B2D6]/25'
                        : 'border-[#EAE0D7] hover:border-[#65B2D6]'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={item.label}
                      className="w-16 h-16 object-contain group-hover:scale-105 transition-transform"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DFD4CA] bg-white/60 py-5 px-3 text-center text-xs text-[#84786E]">
                Chưa có sticker tự vẽ nào. Hãy vẽ bên dưới và bấm <strong>Lưu thành sticker</strong>!
              </div>
            )}

            <DoodlePad
              onSaveSticker={(sticker) => {
                onSaveCustomSticker(sticker);
                onAddAsset(sticker);
                setSelectedStickerGroup('custom');
              }}
            />
          </section>
        )}

        {activeTab === 'photos' && (
          <section className={isMobileLayout ? 'pt-2.5 space-y-4' : 'space-y-4'}>
            <div>
              <h2 className="font-handwriting text-2xl font-semibold text-[#433A33]">
                Khoảnh khắc đáng lưu giữ
              </h2>
              <p className="text-xs text-[#84786E]">
                Tải ảnh kỷ niệm, chọn kiểu khung và viết chú thích tay thật xinh.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              onChange={handlePhotoFileChange}
              className="hidden"
            />

            {/* Khung tải ảnh hoặc xem trước ảnh vừa chọn */}
            {stagedPhotoUrl ? (
              <div className="rounded-2xl bg-[#DCECEE]/45 border border-[#B9D8E2] p-3 flex flex-col items-center">
                <div className="relative">
                  {frameStyle !== 'rounded' && (
                    <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 bg-[#B8D8E6]/90 rotate-[-2deg] z-10" />
                  )}
                  {frameStyle === 'washi' && (
                    <div className="pointer-events-none absolute -bottom-1.5 right-2 w-8 h-3 bg-[#E8C5BA]/90 rotate-[-12deg] z-10" />
                  )}
                  <div
                    className={`bg-white shadow-sm w-40 ${
                      frameStyle === 'polaroid'
                        ? 'p-2 pb-3 border border-[#DCECEE]'
                        : frameStyle === 'washi'
                          ? 'p-2 pb-3'
                          : 'p-1.5 rounded-2xl'
                    }`}
                  >
                    <img
                      src={stagedPhotoUrl}
                      alt={stagedPhotoName || 'Ảnh xem trước'}
                      className={`w-full aspect-[4/3] object-cover ${
                        frameStyle === 'rounded' ? 'rounded-xl' : 'rounded-[1px]'
                      }`}
                    />
                    {photoCaption.trim() && frameStyle !== 'rounded' && (
                      <p className="mt-1 text-center font-handwriting text-sm text-[#433A33] leading-tight break-words">
                        {photoCaption}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[#2F6A85] font-medium hover:underline cursor-pointer"
                  >
                    Đổi ảnh khác
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStagedPhotoUrl(null);
                      setStagedPhotoName('');
                    }}
                    className="inline-flex items-center gap-1 text-[#C45E5E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Bỏ chọn
                  </button>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsPhotoDragOver(true);
                }}
                onDragLeave={() => setIsPhotoDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsPhotoDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processSelectedFile(file);
                }}
                className={`w-full border-2 border-dashed rounded-2xl py-6 px-4 flex flex-col items-center text-center transition-colors cursor-pointer ${
                  isPhotoDragOver
                    ? 'border-[#65B2D6] bg-[#DCECEE]/80'
                    : 'border-[#9AC9DC] bg-[#DCECEE]/45 hover:bg-[#DCECEE]/75'
                }`}
              >
                <Upload className="w-6 h-6 text-[#5B8A9C] mb-2" />
                <span className="font-handwriting text-xl font-semibold text-[#433A33]">
                  Tải ảnh của bạn lên
                </span>
                <span className="text-xs text-[#84786E] mt-0.5">
                  Kéo ảnh vào đây hoặc chọn từ máy
                </span>
                <span className="text-[11px] text-[#9A8E83] mt-1">
                  JPG, PNG hoặc HEIC · Tối đa 10 MB
                </span>
              </div>
            )}

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#84786E] mb-2">
                Kiểu khung ảnh
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'polaroid', label: 'Polaroid cổ điển' },
                    { id: 'washi', label: 'Gắn băng keo washi' },
                    { id: 'rounded', label: 'Bo góc mềm' },
                  ] as const
                ).map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setFrameStyle(style.id)}
                    className={`p-2 rounded-xl border text-center text-[11px] leading-snug transition-all cursor-pointer ${
                      frameStyle === style.id
                        ? 'bg-[#DCECEE] border-[#65B2D6] text-[#2F6A85] font-semibold'
                        : 'bg-white border-[#EAE0D7] text-[#6E6259] hover:border-[#65B2D6]/60'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="photo-caption-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-[#84786E]"
                >
                  Chú thích
                </label>
                <span className="text-[11px] text-[#84786E]">Tùy chọn</span>
              </div>
              <input
                id="photo-caption-input"
                type="text"
                maxLength={60}
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="nắng vàng & chút vị mặn biển"
                className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3 py-2 font-handwriting text-lg text-[#433A33] placeholder:text-[#B0A397] outline-none"
              />
              <p className="text-[11px] text-[#84786E] mt-1">
                chữ viết tay Mali · {photoCaption.length} / 60
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddStagedPhoto}
              className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] text-white font-medium text-sm py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm ảnh vào trang
            </button>
          </section>
        )}
      </div>
    </div>
  );
};
