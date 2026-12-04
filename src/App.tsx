import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Undo2,
  X,
} from 'lucide-react';
import { BookReaderView } from './components/BookReaderView';
import { FriendSubmitView } from './components/FriendSubmitView';
import { OwnerPortalView } from './components/OwnerPortalView';
import { ScrapbookCanvas } from './components/ScrapbookCanvas';
import { CdDiscPlayer, SoundCloudCdModal } from './components/SoundCloudCdModal';
import { ToolPanel } from './components/ToolPanel';
import { TopBar } from './components/TopBar';
import { createInitialPages } from './data/catalog';
import type {
  AppRoute,
  AssetCatalogItem,
  CanvasItem,
  EditorMode,
  EditorTabId,
  FontChoiceId,
  PaperStyleId,
  PhotoFrameStyle,
  ScrapbookPage,
  SoundCloudTrack,
} from './types/editor';
import { exportPageToPng } from './utils/exportPagePng';

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

function parseRoute(pathname: string): AppRoute {
  const readerMatch = pathname.match(/^\/owner\/book\/([^/]+)/);
  if (readerMatch) {
    return { kind: 'reader', bookId: decodeURIComponent(readerMatch[1]) };
  }
  if (pathname.startsWith('/owner')) {
    return { kind: 'owner' };
  }
  const shareMatch = pathname.match(/^\/share\/([^/]+)/);
  if (shareMatch) {
    return { kind: 'share', slug: decodeURIComponent(shareMatch[1]) };
  }
  return { kind: 'solo' };
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function App() {
  const isMobile = useIsMobileViewport();
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : { kind: 'solo' }
  );

  const navigate = useCallback((path: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseRoute(path));
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // State cho Luồng 1 — Khách tự tạo & xuất ảnh
  const [bookTitle, setBookTitle] = useState('Mùa hè còn mãi.');
  const [mode, setMode] = useState<EditorMode>('edit');
  const [activeTab, setActiveTab] = useState<EditorTabId>('paper-text');

  const [pages, setPages] = useState<ScrapbookPage[]>(() => createInitialPages());
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(100);

  const [history, setHistory] = useState<ScrapbookPage[][]>([]);
  const [future, setFuture] = useState<ScrapbookPage[][]>([]);
  const [customStickers, setCustomStickers] = useState<AssetCatalogItem[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  const [soloTrack, setSoloTrack] = useState<SoundCloudTrack | null>(null);
  const [showCdModal, setShowCdModal] = useState(false);
  const [soloCdPlaying, setSoloCdPlaying] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const currentPage = pages[currentPageIdx] ?? pages[0];

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const commitPages = useCallback(
    (updater: (prev: ScrapbookPage[]) => ScrapbookPage[]) => {
      setPages((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-29), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [pages, ...f]);
    setPages(previous);
    setSelectedId(null);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, pages]);
    setPages(next);
    setSelectedId(null);
  };

  const handleChangePaperStyle = (style: PaperStyleId) => {
    commitPages((prev) =>
      prev.map((p, idx) => (idx === currentPageIdx ? { ...p, paperStyle: style } : p))
    );
  };

  const getNextZIndex = (items: CanvasItem[]) =>
    items.reduce((max, item) => Math.max(max, item.zIndex), 0) + 1;

  const handleAddText = (payload: {
    text: string;
    font: FontChoiceId;
    fontSize: number;
    color: string;
  }) => {
    const newId = makeId('text');
    commitPages((prev) =>
      prev.map((p, idx) => {
        if (idx !== currentPageIdx) return p;
        const newItem: CanvasItem = {
          id: newId,
          type: 'text',
          x: 50,
          y: 45,
          widthPct: 56,
          rotation: 0,
          zIndex: getNextZIndex(p.items),
          text: payload.text,
          font: payload.font,
          fontSize: payload.fontSize,
          color: payload.color,
          align: 'center',
        };
        return { ...p, items: [...p.items, newItem] };
      })
    );
    setSelectedId(newId);
    showToast('Đã thêm ghi chú lên trang giấy');
  };

  const handleAddAsset = useCallback(
    (asset: AssetCatalogItem, xPct?: number, yPct?: number) => {
      const newId = makeId('asset');
      const offset = ((currentPage.items.length % 5) - 2) * 3;
      commitPages((prev) =>
        prev.map((p, idx) => {
          if (idx !== currentPageIdx) return p;
          const newItem: CanvasItem = {
            id: newId,
            type: 'asset',
            x: xPct ?? 50 + offset,
            y: yPct ?? 50 + offset,
            widthPct: asset.defaultWidthPct,
            rotation: 0,
            zIndex: getNextZIndex(p.items),
            src: asset.src,
            label: asset.label,
            isJpg: asset.isJpg,
          };
          return { ...p, items: [...p.items, newItem] };
        })
      );
      setSelectedId(newId);
      showToast(`Đã thả ${asset.label} lên trang giấy`);
    },
    [commitPages, currentPage.items.length, currentPageIdx, showToast]
  );

  const handleAddPhoto = (payload: {
    src: string;
    caption: string;
    frameStyle: PhotoFrameStyle;
  }) => {
    const newId = makeId('photo');
    commitPages((prev) =>
      prev.map((p, idx) => {
        if (idx !== currentPageIdx) return p;
        const newItem: CanvasItem = {
          id: newId,
          type: 'photo',
          x: 50,
          y: 48,
          widthPct: 46,
          rotation: -2,
          zIndex: getNextZIndex(p.items),
          src: payload.src,
          caption: payload.caption,
          frameStyle: payload.frameStyle,
          tapeColor: '#B8D8E6',
        };
        return { ...p, items: [...p.items, newItem] };
      })
    );
    setSelectedId(newId);
    showToast('Đã thêm ảnh kỷ niệm lên trang');
  };

  const pendingBeforeRef = React.useRef<ScrapbookPage[] | null>(null);

  const handleUpdateItem = useCallback(
    (id: string, patch: Partial<CanvasItem>, commitHistory = true) => {
      if (!commitHistory) {
        setPages((prev) => {
          if (!pendingBeforeRef.current) {
            pendingBeforeRef.current = prev;
          }
          return prev.map((p, idx) =>
            idx === currentPageIdx
              ? {
                  ...p,
                  items: p.items.map((item) =>
                    item.id === id ? ({ ...item, ...patch } as CanvasItem) : item
                  ),
                }
              : p
          );
        });
      } else {
        setPages((prev) => {
          const snapshotBefore = pendingBeforeRef.current ?? prev;
          pendingBeforeRef.current = null;
          const next =
            Object.keys(patch).length > 0
              ? prev.map((p, idx) =>
                  idx === currentPageIdx
                    ? {
                        ...p,
                        items: p.items.map((item) =>
                          item.id === id ? ({ ...item, ...patch } as CanvasItem) : item
                        ),
                      }
                    : p
                )
              : prev;
          setHistory((h) => [...h.slice(-29), snapshotBefore]);
          setFuture([]);
          return next;
        });
      }
    },
    [currentPageIdx]
  );

  const handleDeleteItem = useCallback(
    (id: string) => {
      commitPages((prev) =>
        prev.map((p, idx) =>
          idx === currentPageIdx
            ? { ...p, items: p.items.filter((item) => item.id !== id) }
            : p
        )
      );
      setSelectedId(null);
      showToast('Đã xóa mục khỏi trang');
    },
    [commitPages, currentPageIdx, showToast]
  );

  const handleReorderItem = useCallback(
    (id: string, direction: 'up' | 'down') => {
      commitPages((prev) =>
        prev.map((p, idx) => {
          if (idx !== currentPageIdx) return p;
          const ordered = [...p.items].sort((a, b) => a.zIndex - b.zIndex);
          const pos = ordered.findIndex((i) => i.id === id);
          if (pos === -1) return p;
          const swapPos = direction === 'up' ? pos + 1 : pos - 1;
          if (swapPos < 0 || swapPos >= ordered.length) return p;
          const nextOrder = [...ordered];
          const [moved] = nextOrder.splice(pos, 1);
          nextOrder.splice(swapPos, 0, moved);
          const reindexed = nextOrder.map((item, i) => ({ ...item, zIndex: i + 1 }));
          return { ...p, items: reindexed };
        })
      );
    },
    [commitPages, currentPageIdx]
  );

  const handleCreateNewBlankPage = () => {
    const newPage: ScrapbookPage = {
      id: makeId('page'),
      paperStyle: 'plain',
      items: [],
    };
    commitPages((prev) => [...prev, newPage]);
    setCurrentPageIdx(pages.length);
    setSelectedId(null);
    showToast(`Đã tạo trang mới (Trang ${pages.length + 1})`);
  };

  const handleExportPng = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportPageToPng(currentPage, currentPageIdx + 1, bookTitle);
      showToast(`Đã tải xuống Trang ${currentPageIdx + 1} dạng ảnh PNG sắc nét!`);
    } catch {
      showToast('Không thể xuất ảnh PNG lúc này, vui lòng thử lại.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      {route.kind === 'owner' && (
        <OwnerPortalView
          onNavigateSolo={() => navigate('/')}
          onOpenShareLink={(slug) => navigate(`/share/${encodeURIComponent(slug)}`)}
          onOpenReader={(bookId) => navigate(`/owner/book/${encodeURIComponent(bookId)}`)}
          onNotify={showToast}
        />
      )}

      {route.kind === 'reader' && (
        <BookReaderView
          bookId={route.bookId}
          onBackToShelf={() => navigate('/owner')}
          onOpenShareLink={(slug) => navigate(`/share/${encodeURIComponent(slug)}`)}
          onNotify={showToast}
        />
      )}

      {route.kind === 'share' && (
        <FriendSubmitView
          slug={route.slug}
          isMobile={isMobile}
          onNavigateSolo={() => navigate('/')}
          onNotify={showToast}
        />
      )}

      {route.kind === 'solo' && (
        <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#DCECEE]">
          <TopBar
            bookTitle={bookTitle}
            onChangeBookTitle={setBookTitle}
            mode={mode}
            onChangeMode={(nextMode) => {
              setMode(nextMode);
              if (nextMode === 'preview') setSelectedId(null);
            }}
            onExportPng={() => void handleExportPng()}
            isExporting={isExporting}
            onOpenMusicModal={() => setShowCdModal(true)}
            onNavigateOwner={() => navigate('/owner')}
            onShowHelp={() => setShowHelpModal(true)}
          />

          {/* Khung làm việc chính: Desktop trái–phải, Mobile xếp dọc trên–dưới */}
          <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Cột công cụ: Trái trên Desktop, Ngăn dưới trên Mobile */}
            {mode === 'edit' && (
              <aside className="order-2 lg:order-1 w-full lg:w-[375px] xl:w-[395px] h-[44dvh] min-h-[250px] max-h-[390px] lg:h-full lg:max-h-none shrink-0 bg-[#FAF6F2] rounded-t-3xl lg:rounded-none shadow-[0_-10px_30px_rgba(67,58,51,0.12)] lg:shadow-none border-t border-[#E5D9CE] lg:border-t-0 lg:border-r lg:border-[#E8DDD3] flex flex-col overflow-hidden z-20">
                <div className="lg:hidden flex justify-center pt-2 pb-1 shrink-0">
                  <span className="w-10 h-1 rounded-full bg-[#D8CBC0]" />
                </div>

                <div className="flex-1 min-h-0">
                  <ToolPanel
                    activeTab={activeTab}
                    onChangeTab={setActiveTab}
                    paperStyle={currentPage.paperStyle}
                    onChangePaperStyle={handleChangePaperStyle}
                    onAddText={handleAddText}
                    onAddAsset={(asset) => handleAddAsset(asset)}
                    customStickers={customStickers}
                    onSaveCustomSticker={(sticker) =>
                      setCustomStickers((prev) => [sticker, ...prev])
                    }
                    onAddPhoto={handleAddPhoto}
                    onNotify={showToast}
                    isMobileLayout={isMobile}
                  />
                </div>
              </aside>
            )}

            {/* Khu vực trang giấy 3:4: Phải trên Desktop, Trên cùng ở Mobile */}
            <section className="order-1 lg:order-2 flex-1 min-h-0 bg-[#DCECEE] flex flex-col overflow-hidden relative">
              {/* Thanh điều khiển phụ phía trên canvas */}
              <div className="px-4 sm:px-6 pt-2.5 pb-1 flex items-center justify-between text-xs text-[#5E737A] shrink-0">
                <span className="hidden lg:inline text-[11px] font-semibold tracking-wider uppercase text-[#5E737A]">
                  Trang của bạn
                </span>

                {/* Hoàn tác / Làm lại */}
                <div className="flex items-center gap-1 lg:ml-auto lg:mr-3">
                  <button
                    type="button"
                    disabled={history.length === 0}
                    onClick={handleUndo}
                    title="Hoàn tác"
                    className="p-1.5 rounded-lg hover:bg-white/60 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Undo2 className="w-4 h-4 text-[#433A33]" />
                  </button>
                  <button
                    type="button"
                    disabled={future.length === 0}
                    onClick={handleRedo}
                    title="Làm lại"
                    className="p-1.5 rounded-lg hover:bg-white/60 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Redo2 className="w-4 h-4 text-[#433A33]" />
                  </button>
                </div>

                {/* Mức thu phóng */}
                <label className="inline-flex items-center gap-1 text-xs font-medium text-[#433A33] bg-white/55 hover:bg-white/80 px-2.5 py-1 rounded-full border border-white/80 cursor-pointer">
                  <select
                    aria-label="Tỷ lệ hiển thị trang"
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="bg-transparent outline-none cursor-pointer text-xs font-medium"
                  >
                    <option value={75}>75%</option>
                    <option value={90}>90%</option>
                    <option value={100}>100%</option>
                    <option value={115}>115%</option>
                  </select>
                </label>
              </div>

              {/* Vùng cuộn chứa trang giấy 3:4 — dùng justify-start để thanh chỉnh sửa phía trên luôn nhìn thấy ở 100% */}
              <div className="flex-1 min-h-0 overflow-y-auto soft-scroll px-4 pt-1 pb-4 flex flex-col items-center justify-start">
                <ScrapbookCanvas
                  page={currentPage}
                  pageNumber={currentPageIdx + 1}
                  mode={mode}
                  zoom={zoom}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleDeleteItem}
                  onReorderItem={handleReorderItem}
                  onDropCatalogAsset={(asset, xPct, yPct) =>
                    handleAddAsset(asset, xPct, yPct)
                  }
                />

                {/* Thanh chuyển trang & nút tạo trang mới */}
                <div className="mt-3 flex flex-col items-center gap-1.5 shrink-0">
                  <div className="inline-flex items-center bg-white/95 rounded-full shadow-xs border border-white px-2 py-1 gap-1 text-xs text-[#433A33]">
                    <button
                      type="button"
                      disabled={currentPageIdx === 0}
                      onClick={() => {
                        setCurrentPageIdx((i) => Math.max(0, i - 1));
                        setSelectedId(null);
                      }}
                      aria-label="Trang trước"
                      className="p-1 rounded-full hover:bg-[#DCECEE]/70 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 font-medium tabular-nums">
                      Trang {currentPageIdx + 1} / {pages.length}
                    </span>
                    <button
                      type="button"
                      disabled={currentPageIdx >= pages.length - 1}
                      onClick={() => {
                        setCurrentPageIdx((i) => Math.min(pages.length - 1, i + 1));
                        setSelectedId(null);
                      }}
                      aria-label="Trang sau"
                      className="p-1 rounded-full hover:bg-[#DCECEE]/70 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    <span className="w-px h-4 bg-[#E5DDD5] mx-0.5" />

                    <button
                      type="button"
                      onClick={handleCreateNewBlankPage}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-[#DCECEE]/80 text-[#2F6A85] font-medium cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tạo trang mới
                    </button>
                  </div>

                  <p className="hidden sm:block text-[11px] text-[#667D85]">
                    Kéo để di chuyển · Kéo góc để phóng to/thu nhỏ · Xoay để tạo nét riêng
                  </p>
                </div>

                {/* Thẻ phát nhạc CD nhỏ gọn khi khách đã gắn nhạc (Desktop) */}
                {soloTrack && (
                  <div className="mt-4 lg:mt-0 lg:absolute lg:bottom-4 lg:left-5 bg-[#FAF6F2]/95 backdrop-blur border border-[#E5D9CE] rounded-2xl p-2.5 shadow-md flex items-center gap-3 max-w-[290px] z-20">
                    <CdDiscPlayer
                      track={soloTrack}
                      size="sm"
                      isPlaying={soloCdPlaying}
                      onTogglePlay={() => setSoloCdPlaying((p) => !p)}
                      onWidgetPlayStateChange={setSoloCdPlaying}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#84786E]">
                        Nhạc nền trang
                      </p>
                      <p className="font-handwriting text-lg font-semibold text-[#433A33] leading-tight truncate">
                        {soloTrack.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSoloCdPlaying((p) => !p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E2D6CA] text-[11px] font-medium text-[#433A33] cursor-pointer"
                        >
                          {soloCdPlaying ? (
                            <>
                              <Pause className="w-3 h-3 text-[#65B2D6]" />
                              Tạm dừng
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-[#65B2D6] fill-[#65B2D6]" />
                              Phát
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCdModal(true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#DCECEE]/70 text-[11px] font-medium text-[#2F6A85] cursor-pointer"
                        >
                          <Music className="w-3 h-3" />
                          Đổi nhạc
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleExportPng()}
                        className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-[11px] font-medium cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        Tải ảnh PNG
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </main>

          {/* Popup Gắn Nhạc Dạng Máy Phát Đĩa CD SoundCloud */}
          {showCdModal && (
            <SoundCloudCdModal
              initialTrack={soloTrack}
              confirmLabel="Xác nhận & Lưu nhạc"
              onClose={() => setShowCdModal(false)}
              onSkip={() => {
                setSoloTrack(null);
                setSoloCdPlaying(false);
                setShowCdModal(false);
                showToast('Đã bỏ qua nhạc nền. Bạn có thể xuất ảnh PNG bất cứ lúc nào!');
              }}
              onConfirm={(track) => {
                setSoloTrack(track);
                setShowCdModal(false);
                showToast(`Đã gắn đĩa nhạc CD: ${track.title}`);
              }}
            />
          )}

          {/* Hộp thoại hướng dẫn nhanh */}
          {showHelpModal && (
            <div
              onClick={() => setShowHelpModal(false)}
              className="fixed inset-0 z-50 bg-[#433A33]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-xl p-6 text-sm text-[#433A33]"
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-[Lora] text-xl font-medium">Hướng dẫn nhanh</h2>
                  <button
                    type="button"
                    onClick={() => setShowHelpModal(false)}
                    aria-label="Đóng hướng dẫn"
                    className="p-1.5 rounded-full hover:bg-[#EFE6DD] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-[#6E6259]">
                  <li>
                    <strong className="text-[#433A33]">Chọn mẫu giấy &amp; viết chữ:</strong>{' '}
                    Đổi nền giấy, chọn font chữ viết tay{' '}
                    <span className="font-handwriting text-base text-[#433A33]">Mali</span>{' '}
                    hoặc <span className="font-script text-lg text-[#433A33]">Dancing Script</span>,
                    màu mực và nhấn <em>Thêm chữ lên trang</em>.
                  </li>
                  <li>
                    <strong className="text-[#433A33]">Thả nhân vật &amp; sticker:</strong>{' '}
                    Trên máy tính có thể kéo thả trực tiếp sang trang 3:4; trên điện thoại
                    hãy <strong>chạm 2 lần</strong> vào mục bạn thích.
                  </li>
                  <li>
                    <strong className="text-[#433A33]">Gắn nhạc CD &amp; Xuất PNG:</strong>{' '}
                    Bấm <em>Hoàn tất &amp; Gắn nhạc</em> để dán link SoundCloud, đổi bìa đĩa
                    tròn và tải trang 3:4 thành ảnh PNG sắc nét.
                  </li>
                  <li>
                    <strong className="text-[#433A33]">Kệ lưu bút của chủ sổ:</strong> Bấm{' '}
                    <em>Kệ lưu bút</em> trên thanh trên để tạo cuốn sổ riêng, lấy link chia
                    sẻ và mã QR gửi cho bạn bè.
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => setShowHelpModal(false)}
                  className="mt-5 w-full bg-[#65B2D6] hover:bg-[#53A2C7] text-white font-medium py-2.5 rounded-xl cursor-pointer transition-colors"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Thông báo nhanh (Toast) dùng chung cho cả 3 luồng */}
      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] bg-[#433A33] text-white text-xs sm:text-sm px-4 py-2 rounded-full shadow-lg pointer-events-none">
          {toastMessage}
        </div>
      )}
    </>
  );
}

export default App;
