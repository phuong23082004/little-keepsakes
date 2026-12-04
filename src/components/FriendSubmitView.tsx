import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Disc3,
  Eye,
  Heart,
  Lock,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  Send,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  getBookBySlug,
  getMySubmittedEntryForBook,
  submitFriendEntry,
} from '../data/storage';
import type {
  AssetCatalogItem,
  CanvasItem,
  EditorMode,
  EditorTabId,
  FontChoiceId,
  KeepsakeBook,
  PaperStyleId,
  PhotoFrameStyle,
  ScrapbookPage,
  SoundCloudTrack,
} from '../types/editor';
import { ScrapbookCanvas } from './ScrapbookCanvas';
import { CdDiscPlayer, SoundCloudCdModal } from './SoundCloudCdModal';
import { ToolPanel } from './ToolPanel';

interface FriendSubmitViewProps {
  slug: string;
  isMobile: boolean;
  onNavigateSolo: () => void;
  onNotify: (msg: string) => void;
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const FriendSubmitView: React.FC<FriendSubmitViewProps> = ({
  slug,
  isMobile,
  onNavigateSolo,
  onNotify,
}) => {
  const [book, setBook] = useState<KeepsakeBook | null>(null);
  const [loadingBook, setLoadingBook] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [panelSection, setPanelSection] = useState<'info' | 'decorate'>('info');
  const [activeTab, setActiveTab] = useState<EditorTabId>('paper-text');
  const [mode, setMode] = useState<EditorMode>('edit');
  const [zoom, setZoom] = useState<number>(100);

  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [page, setPage] = useState<ScrapbookPage>(() => ({
    id: makeId('friend-page'),
    paperStyle: 'plain',
    items: [],
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<ScrapbookPage[]>([]);
  const [future, setFuture] = useState<ScrapbookPage[]>([]);
  const [customStickers, setCustomStickers] = useState<AssetCatalogItem[]>([]);

  const [attachedTrack, setAttachedTrack] = useState<SoundCloudTrack | null>(null);
  const [showCdModal, setShowCdModal] = useState(false);
  const [pendingSendAfterCd, setPendingSendAfterCd] = useState(false);

  const [submittedEntry, setSubmittedEntry] = useState<{
    senderName: string;
    message: string;
    page: ScrapbookPage;
    music: SoundCloudTrack | null;
  } | null>(null);
  const [alreadySubmittedBefore, setAlreadySubmittedBefore] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const pendingBeforeRef = useRef<ScrapbookPage | null>(null);

  // Tải thông tin cuốn sổ công khai theo slug & kiểm tra xem bạn này đã gửi 1 trang chưa
  useEffect(() => {
    let cancelled = false;
    setLoadingBook(true);
    setSubmittedEntry(null);
    setAlreadySubmittedBefore(false);
    setIsEditingExisting(false);
    setPreviewPlaying(false);
    void getBookBySlug(slug).then(async (found) => {
      if (cancelled) return;
      setBook(found);
      if (found) {
        const mine = await getMySubmittedEntryForBook(slug, found.id);
        if (!cancelled && mine) {
          setSubmittedEntry({
            senderName: mine.senderName,
            message: mine.message,
            page: mine.page,
            music: mine.music,
          });
          setAlreadySubmittedBefore(true);
        }
      }
      if (!cancelled) {
        setLoadingBook(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loadingBook) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex items-center justify-center p-6">
        <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] px-8 py-6 text-center shadow-sm">
          <p className="font-handwriting text-2xl text-[#433A33]">
            Đang mở trang lưu bút...
          </p>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-lg p-8">
          <BookOpen className="w-10 h-10 text-[#65B2D6] mx-auto mb-3" />
          <h1 className="font-handwriting text-3xl font-semibold text-[#433A33]">
            Không tìm thấy cuốn sổ này
          </h1>
          <p className="mt-2 text-sm text-[#84786E]">
            Liên kết chia sẻ có thể đã thay đổi hoặc cuốn sổ chưa được tạo trên trình duyệt này.
          </p>
          <button
            type="button"
            onClick={onNavigateSolo}
            className="mt-5 inline-flex items-center gap-2 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về trình tạo lưu bút tự do
          </button>
        </div>
      </div>
    );
  }

  const commitPage = (updater: (prev: ScrapbookPage) => ScrapbookPage) => {
    setPage((prev) => {
      const next = updater(prev);
      setHistory((h) => [...h.slice(-29), prev]);
      setFuture([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [page, ...f]);
    setPage(prev);
    setSelectedId(null);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, page]);
    setPage(next);
    setSelectedId(null);
  };

  const nextZ = (items: CanvasItem[]) =>
    items.reduce((m, i) => Math.max(m, i.zIndex), 0) + 1;

  const handleAddText = (payload: {
    text: string;
    font: FontChoiceId;
    fontSize: number;
    color: string;
  }) => {
    const id = makeId('text');
    commitPage((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          type: 'text',
          x: 50,
          y: 45,
          widthPct: 58,
          rotation: 0,
          zIndex: nextZ(prev.items),
          text: payload.text,
          font: payload.font,
          fontSize: payload.fontSize,
          color: payload.color,
          align: 'center',
        },
      ],
    }));
    setSelectedId(id);
    onNotify('Đã thêm chữ lên trang lưu bút');
  };

  const handleAddAsset = (asset: AssetCatalogItem, xPct?: number, yPct?: number) => {
    const id = makeId('asset');
    const offset = ((page.items.length % 5) - 2) * 3;
    commitPage((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          type: 'asset',
          x: xPct ?? 50 + offset,
          y: yPct ?? 50 + offset,
          widthPct: asset.defaultWidthPct,
          rotation: 0,
          zIndex: nextZ(prev.items),
          src: asset.src,
          label: asset.label,
        },
      ],
    }));
    setSelectedId(id);
    onNotify(`Đã thả ${asset.label} lên trang`);
  };

  const handleAddPhoto = (payload: {
    src: string;
    caption: string;
    frameStyle: PhotoFrameStyle;
  }) => {
    const id = makeId('photo');
    commitPage((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          type: 'photo',
          x: 50,
          y: 48,
          widthPct: 46,
          rotation: -2,
          zIndex: nextZ(prev.items),
          src: payload.src,
          caption: payload.caption,
          frameStyle: payload.frameStyle,
          tapeColor: '#B8D8E6',
        },
      ],
    }));
    setSelectedId(id);
    onNotify('Đã thêm ảnh kỷ niệm lên trang');
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<CanvasItem>,
    commitHistory = true
  ) => {
    if (!commitHistory) {
      setPage((prev) => {
        if (!pendingBeforeRef.current) pendingBeforeRef.current = prev;
        return {
          ...prev,
          items: prev.items.map((item) =>
            item.id === id ? ({ ...item, ...patch } as CanvasItem) : item
          ),
        };
      });
    } else {
      setPage((prev) => {
        const before = pendingBeforeRef.current ?? prev;
        pendingBeforeRef.current = null;
        const next =
          Object.keys(patch).length > 0
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.id === id ? ({ ...item, ...patch } as CanvasItem) : item
                ),
              }
            : prev;
        setHistory((h) => [...h.slice(-29), before]);
        setFuture([]);
        return next;
      });
    }
  };

  const handleDeleteItem = (id: string) => {
    commitPage((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
    }));
    setSelectedId(null);
  };

  const handleReorderItem = (id: string, direction: 'up' | 'down') => {
    commitPage((prev) => {
      const ordered = [...prev.items].sort((a, b) => a.zIndex - b.zIndex);
      const pos = ordered.findIndex((i) => i.id === id);
      if (pos === -1) return prev;
      const swap = direction === 'up' ? pos + 1 : pos - 1;
      if (swap < 0 || swap >= ordered.length) return prev;
      const copy = [...ordered];
      const [moved] = copy.splice(pos, 1);
      copy.splice(swap, 0, moved);
      return {
        ...prev,
        items: copy.map((it, idx) => ({ ...it, zIndex: idx + 1 })),
      };
    });
  };

  const finalizeSubmit = async (musicToSave: SoundCloudTrack | null) => {
    const cleanName = senderName.trim();
    if (!cleanName || !book || isSubmitting) return;
    setIsSubmitting(true);

    // Lưu lưu bút mới (tuyệt đối không truy vấn hay hiển thị lưu bút của bạn bè khác)
    const finalPage: ScrapbookPage =
      page.items.length === 0 && message.trim()
        ? {
            ...page,
            items: [
              {
                id: makeId('auto-msg'),
                type: 'text',
                x: 50,
                y: 44,
                widthPct: 72,
                rotation: 0,
                zIndex: 1,
                text: message.trim(),
                font: 'caveat',
                fontSize: 28,
                color: '#433A33',
                align: 'center',
              },
              {
                id: makeId('auto-sign'),
                type: 'text',
                x: 50,
                y: 66,
                widthPct: 60,
                rotation: 0,
                zIndex: 2,
                text: `— Gửi từ ${cleanName}`,
                font: 'caveat',
                fontSize: 20,
                color: '#84786E',
                align: 'center',
              },
            ],
          }
        : page;

    try {
      const res = await submitFriendEntry(
        book.slug,
        {
          bookId: book.id,
          senderName: cleanName,
          message: message.trim(),
          page: finalPage,
          music: musicToSave,
        },
        { replaceExisting: isEditingExisting }
      );

      if (!res.ok) {
        setSubmittedEntry({
          senderName: res.existingEntry.senderName,
          message: res.existingEntry.message,
          page: res.existingEntry.page,
          music: res.existingEntry.music,
        });
        setAlreadySubmittedBefore(true);
        setPendingSendAfterCd(false);
        onNotify(res.error);
        return;
      }

      setSubmittedEntry({
        senderName: cleanName,
        message: message.trim(),
        page: res.entry.page,
        music: res.entry.music,
      });
      setAlreadySubmittedBefore(false);
      setIsEditingExisting(false);
      setPendingSendAfterCd(false);
      onNotify(
        res.replaced
          ? 'Đã cập nhật lại trang lưu bút của bạn!'
          : 'Đã gửi lưu bút thành công!'
      );
    } catch {
      onNotify('Không thể gửi lưu bút lúc này, vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClickSendButton = () => {
    if (!senderName.trim()) {
      setPanelSection('info');
      onNotify('Vui lòng nhập tên của bạn trước khi gửi lưu bút.');
      return;
    }
    if (!attachedTrack) {
      setPendingSendAfterCd(true);
      setShowCdModal(true);
      return;
    }
    void finalizeSubmit(attachedTrack);
  };

  // Màn hình xác nhận sau khi bạn bè gửi lưu bút thành công (ẩn toàn bộ lưu bút của người khác)
  if (submittedEntry) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex flex-col">
        <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-4 sm:px-6 flex items-center justify-between">
          <span className="font-handwriting text-2xl sm:text-3xl font-semibold text-[#433A33] truncate">
            {book.title}
          </span>
          <button
            type="button"
            onClick={onNavigateSolo}
            className="text-xs sm:text-sm font-medium text-[#2F6A85] hover:underline cursor-pointer"
          >
            Về trình tạo tự do
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-center">
            {/* Xem lại trang 3:4 của chính bạn */}
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5E737A] mb-2">
                Trang lưu bút của bạn
              </span>
              <ScrapbookCanvas
                page={submittedEntry.page}
                pageNumber={1}
                mode="preview"
                zoom={90}
                selectedId={null}
                onSelect={() => {}}
                onUpdateItem={() => {}}
                onDeleteItem={() => {}}
                onReorderItem={() => {}}
                onDropCatalogAsset={() => {}}
              />
            </div>

            {/* Thẻ xác nhận "Đã gửi thành công!" + Đĩa CD nhạc đã gắn */}
            <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_18px_45px_rgba(67,58,51,0.12)] p-6 sm:p-7 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-[#DCECEE] text-[#2F6A85] flex items-center justify-center mb-3">
                <Check className="w-6 h-6 stroke-[2.5]" />
              </div>

              <h1 className="font-handwriting text-4xl font-semibold text-[#433A33]">
                {alreadySubmittedBefore
                  ? 'Bạn đã gửi trang lưu bút!'
                  : 'Đã gửi thành công!'}
              </h1>
              <p className="mt-2 font-handwriting text-xl text-[#6E6259] leading-snug">
                {alreadySubmittedBefore
                  ? `Mỗi người bạn chỉ gửi 1 trang cho cuốn sổ "${book.title}". Bạn có thể xem lại hoặc sửa trang của mình bên dưới.`
                  : `Một mảnh ký ức của ${submittedEntry.senderName} đã nằm gọn trong cuốn sổ của ${book.ownerName}.`}
              </p>

              {/* Xem trước đĩa CD nhạc đã gắn */}
              {submittedEntry.music ? (
                <div className="mt-5 w-full rounded-2xl bg-[#F2E4D9]/80 border border-[#E6D6C7] p-4 flex flex-col items-center">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#84786E] mb-2.5">
                    Đĩa nhạc SoundCloud đã gắn
                  </span>
                  <CdDiscPlayer
                    track={submittedEntry.music}
                    size="sm"
                    isPlaying={previewPlaying}
                    onTogglePlay={() => setPreviewPlaying((p) => !p)}
                    onWidgetPlayStateChange={setPreviewPlaying}
                  />
                  <p className="mt-2.5 font-handwriting text-xl font-medium text-[#433A33]">
                    {submittedEntry.music.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPreviewPlaying((p) => !p)}
                    className="mt-2 inline-flex items-center gap-1.5 bg-white hover:bg-[#FAF6F2] text-xs font-medium text-[#433A33] px-3.5 py-1.5 rounded-full border border-[#E2D6CA] shadow-2xs cursor-pointer"
                  >
                    {previewPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#65B2D6]" />
                        Tạm dừng nhạc
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#65B2D6] fill-[#65B2D6]" />
                        Nghe lại giai điệu
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="mt-5 w-full rounded-2xl bg-white/80 border border-[#EAE0D7] px-4 py-3 text-xs text-[#84786E]">
                  Bạn đã gửi trang lưu bút không kèm nhạc nền.
                </div>
              )}

              <div className="mt-4 inline-flex items-start gap-2 text-left text-[11.5px] text-[#6E6259] bg-[#DCECEE]/55 rounded-xl px-3.5 py-2.5">
                <Lock className="w-3.5 h-3.5 text-[#2F6A85] shrink-0 mt-0.5" />
                <span>
                  Mỗi người bạn chỉ viết và gửi <strong>1 trang duy nhất</strong> cho cuốn
                  sổ này. Toàn bộ lưu bút của những người bạn khác đều được ẩn hoàn toàn.
                </span>
              </div>

              <div className="mt-5 w-full flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSenderName(submittedEntry.senderName);
                    setMessage(submittedEntry.message);
                    setPage(submittedEntry.page);
                    setAttachedTrack(submittedEntry.music);
                    setIsEditingExisting(true);
                    setSubmittedEntry(null);
                    setPreviewPlaying(false);
                  }}
                  className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-sm font-medium py-2.5 rounded-xl cursor-pointer transition-colors"
                >
                  Chỉnh sửa &amp; cập nhật lại trang của bạn
                </button>
                <button
                  type="button"
                  onClick={onNavigateSolo}
                  className="w-full bg-white hover:bg-[#F3ECE5] text-[#6E6259] text-xs font-medium py-2 rounded-xl border border-[#E5D9CE] cursor-pointer transition-colors"
                >
                  Tự tạo trang lưu bút riêng cho mình
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#DCECEE]">
      {/* Thanh trên cùng cho Luồng 2 */}
      <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onNavigateSolo}
            title="Về trình tạo tự do"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-[#F2E4D9] text-[#433A33] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-script text-2xl sm:text-[26px] font-bold text-[#433A33] truncate leading-none">
              {book.title}
            </h1>
            <p className="text-[11px] text-[#84786E] truncate mt-0.5">
              {isEditingExisting
                ? `Đang sửa trang lưu bút duy nhất của bạn · Tặng ${book.ownerName}`
                : `Gửi 1 trang lưu bút tặng ${book.ownerName} · Không cần đăng nhập`}
            </p>
          </div>
        </div>

        {/* Chỉnh sửa / Xem trước */}
        <div className="inline-flex items-center bg-[#EFE7DF] p-1 rounded-full border border-[#E5D9CE] shrink-0">
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
              mode === 'edit' ? 'bg-white text-[#433A33] shadow-xs' : 'text-[#84786E]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chỉnh sửa</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('preview');
              setSelectedId(null);
            }}
            className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
              mode === 'preview' ? 'bg-white text-[#433A33] shadow-xs' : 'text-[#84786E]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Xem trước</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleClickSendButton}
          className="inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] disabled:opacity-60 text-white text-xs sm:text-sm font-medium px-3.5 sm:px-4 py-2 rounded-full shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isEditingExisting ? 'Cập nhật trang' : 'Gửi lưu bút'}</span>
        </button>
      </header>

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Cột công cụ bạn bè: Trái trên Desktop, Ngăn dưới trên Mobile */}
        {mode === 'edit' && (
          <aside className="order-2 lg:order-1 w-full lg:w-[380px] xl:w-[400px] h-[45dvh] min-h-[260px] max-h-[410px] lg:h-full lg:max-h-none shrink-0 bg-[#FAF6F2] rounded-t-3xl lg:rounded-none shadow-[0_-10px_30px_rgba(67,58,51,0.12)] lg:shadow-none border-t border-[#E5D9CE] lg:border-t-0 lg:border-r lg:border-[#E8DDD3] flex flex-col overflow-hidden z-20">
            <div className="lg:hidden flex justify-center pt-2 pb-1 shrink-0">
              <span className="w-10 h-1 rounded-full bg-[#D8CBC0]" />
            </div>

            {/* Chuyển nhanh giữa Thông tin gửi/Nhạc CD và Bộ công cụ trang trí */}
            <div className="px-4 pt-2 lg:pt-4 pb-2.5 border-b border-[#EFE6DD] shrink-0">
              <div className="grid grid-cols-2 gap-1.5 bg-[#EFE7DF] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPanelSection('info')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    panelSection === 'info'
                      ? 'bg-white text-[#433A33] shadow-2xs'
                      : 'text-[#6E6259]'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5 text-[#C67B5C]" />
                  Lời nhắn &amp; Nhạc CD
                </button>
                <button
                  type="button"
                  onClick={() => setPanelSection('decorate')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    panelSection === 'decorate'
                      ? 'bg-white text-[#2F6A85] shadow-2xs'
                      : 'text-[#6E6259]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#65B2D6]" />
                  Trang trí trang 3:4
                </button>
              </div>
            </div>

            {panelSection === 'info' ? (
              <div className="flex-1 overflow-y-auto soft-scroll px-5 py-4 space-y-4">
                <div>
                  <h2 className="font-handwriting text-3xl font-semibold text-[#433A33] leading-none">
                    Gửi chút nắng yêu thương
                  </h2>
                  <p className="text-xs text-[#84786E] mt-1">
                    Trang lưu bút dành cho {book.ownerName}, do chính bạn tự tay trang trí.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="friend-name"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#84786E] mb-1.5"
                  >
                    Tên của bạn <span className="text-[#C45E5E]">*</span>
                  </label>
                  <input
                    id="friend-name"
                    type="text"
                    maxLength={40}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="VD: Minh Thư"
                    className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2.5 text-sm text-[#433A33] placeholder:text-[#B0A397] outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="friend-message"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#84786E] mb-1.5"
                  >
                    Một lời nhắn nhỏ
                  </label>
                  <textarea
                    id="friend-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Chẳng cần kế hoạch, chỉ cần chúng ta mãi nhớ ngày hôm nay..."
                    className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2 font-handwriting text-xl text-[#433A33] placeholder:text-[#B0A397] outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const textToDrop =
                        message.trim() || 'Chúc cậu luôn rạng rỡ và bình an nhé!';
                      handleAddText({
                        text: textToDrop,
                        font: 'caveat',
                        fontSize: 24,
                        color: '#433A33',
                      });
                    }}
                    className="mt-2 w-full bg-white hover:bg-[#F2E4D9]/60 text-[#433A33] text-xs font-medium py-2 rounded-xl border border-[#E2D6CA] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#65B2D6]" />
                    Thêm lời nhắn này lên trang giấy
                  </button>
                </div>

                {/* Gắn đĩa nhạc CD SoundCloud */}
                <div className="pt-2 border-t border-[#EDE3DA]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#84786E] mb-2">
                    Nhạc đĩa CD SoundCloud
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSendAfterCd(false);
                      setShowCdModal(true);
                    }}
                    className="w-full rounded-2xl bg-white hover:bg-[#DCECEE]/35 border border-[#E2D6CA] p-3 flex items-center gap-3 text-left transition-colors cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-full bg-[#DCECEE] text-[#2F6A85] flex items-center justify-center shrink-0">
                      {attachedTrack ? (
                        <Disc3 className="w-5 h-5 animate-spin" style={{ animationDuration: '6s' }} />
                      ) : (
                        <Music className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#433A33] truncate">
                        {attachedTrack
                          ? attachedTrack.title
                          : 'Gắn bài hát SoundCloud'}
                      </p>
                      <p className="text-[11px] text-[#84786E] truncate">
                        {attachedTrack
                          ? 'Nhấn để đổi bài hát hoặc ảnh bìa đĩa CD'
                          : 'Chọn đĩa CD & ảnh bìa tròn cho trang của bạn'}
                      </p>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPanelSection('decorate')}
                  className="w-full bg-[#DCECEE]/75 hover:bg-[#DCECEE] text-[#2F6A85] text-xs font-semibold py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Mở bộ công cụ dán sticker, nhân vật &amp; ảnh →
                </button>

                <p className="text-[11px] text-center text-[#84786E] pt-1">
                  Chỉ {book.ownerName} mới xem được lưu bút của bạn. Lưu bút của những
                  người bạn khác luôn được ẩn.
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0">
                <ToolPanel
                  activeTab={activeTab}
                  onChangeTab={setActiveTab}
                  paperStyle={page.paperStyle}
                  onChangePaperStyle={(style: PaperStyleId) =>
                    commitPage((prev) => ({ ...prev, paperStyle: style }))
                  }
                  onAddText={handleAddText}
                  onAddAsset={(asset) => handleAddAsset(asset)}
                  customStickers={customStickers}
                  onSaveCustomSticker={(s) => setCustomStickers((p) => [s, ...p])}
                  onAddPhoto={handleAddPhoto}
                  onNotify={onNotify}
                  isMobileLayout={isMobile}
                />
              </div>
            )}
          </aside>
        )}

        {/* Trang giấy 3:4 của bạn bè */}
        <section className="order-1 lg:order-2 flex-1 min-h-0 bg-[#DCECEE] flex flex-col overflow-hidden relative">
          <div className="px-4 sm:px-6 pt-2.5 pb-1 flex items-center justify-between text-xs text-[#5E737A] shrink-0">
            <span className="hidden lg:inline text-[11px] font-semibold tracking-wider uppercase text-[#5E737A]">
              Trang lưu bút của bạn
            </span>

            <div className="flex items-center gap-1 lg:ml-auto lg:mr-3">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                title="Hoàn tác"
                className="p-1.5 rounded-lg hover:bg-white/60 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4 text-[#433A33]" />
              </button>
              <button
                type="button"
                disabled={future.length === 0}
                onClick={handleRedo}
                title="Làm lại"
                className="p-1.5 rounded-lg hover:bg-white/60 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-4 h-4 text-[#433A33]" />
              </button>
            </div>

            <label className="inline-flex items-center gap-1 text-xs font-medium text-[#433A33] bg-white/55 px-2.5 py-1 rounded-full border border-white/80 cursor-pointer">
              <select
                aria-label="Tỷ lệ hiển thị"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="bg-transparent outline-none cursor-pointer text-xs font-medium"
              >
                <option value={75}>75%</option>
                <option value={90}>90%</option>
                <option value={100}>100%</option>
              </select>
            </label>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto soft-scroll px-4 pt-1 pb-4 flex flex-col items-center justify-start">
            <ScrapbookCanvas
              page={page}
              pageNumber={1}
              mode={mode}
              zoom={zoom}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
              onReorderItem={handleReorderItem}
              onDropCatalogAsset={(asset, xPct, yPct) => handleAddAsset(asset, xPct, yPct)}
            />

            <p className="mt-3 text-[11px] text-[#5E737A] text-center">
              Trang lưu bút của bạn được bảo mật riêng tư · Các trang của bạn bè khác luôn
              được ẩn.
            </p>
          </div>
        </section>
      </main>

      {showCdModal && (
        <SoundCloudCdModal
          initialTrack={attachedTrack}
          confirmLabel={pendingSendAfterCd ? 'Xác nhận & Gửi lưu bút' : 'Lưu đĩa nhạc CD'}
          onClose={() => {
            setShowCdModal(false);
            setPendingSendAfterCd(false);
          }}
          onSkip={() => {
            setShowCdModal(false);
            if (pendingSendAfterCd) {
              void finalizeSubmit(null);
            }
          }}
          onConfirm={(track) => {
            setAttachedTrack(track);
            setShowCdModal(false);
            if (pendingSendAfterCd) {
              void finalizeSubmit(track);
            } else {
              onNotify(`Đã gắn đĩa CD: ${track.title}`);
            }
          }}
        />
      )}
    </div>
  );
};
