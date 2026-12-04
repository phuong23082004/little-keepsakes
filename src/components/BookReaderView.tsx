import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  LayoutGrid,
  Lock,
  Music,
  Pause,
  Play,
  QrCode,
  Trash2,
} from 'lucide-react';
import {
  deleteEntryForOwner,
  getBookWithEntriesForOwner,
} from '../data/storage';
import type { FriendEntry, KeepsakeBook } from '../types/editor';
import { exportPageToPng } from '../utils/exportPagePng';
import { ScrapbookCanvas } from './ScrapbookCanvas';
import { ShareBookModal } from './ShareBookModal';
import { CdDiscPlayer } from './SoundCloudCdModal';

interface BookReaderViewProps {
  bookId: string;
  onBackToShelf: () => void;
  onOpenShareLink: (slug: string) => void;
  onNotify: (msg: string) => void;
}

function formatViDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export const BookReaderView: React.FC<BookReaderViewProps> = ({
  bookId,
  onBackToShelf,
  onOpenShareLink,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [guardError, setGuardError] = useState<string | null>(null);
  const [book, setBook] = useState<KeepsakeBook | null>(null);
  const [entries, setEntries] = useState<FriendEntry[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipState, setFlipState] = useState<{
    fromIdx: number;
    toIdx: number;
    dir: 'next' | 'prev';
  } | null>(null);
  const flipTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [musicStatus, setMusicStatus] = useState('Sẵn sàng phát');
  const [isExporting, setIsExporting] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<FriendEntry | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    setFlipState(null);
    setLoading(true);
    setGuardError(null);
    setIsPlaying(false);

    void getBookWithEntriesForOwner(bookId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        setGuardError(res.error);
        setBook(null);
        setEntries([]);
        return;
      }
      setBook(res.book);
      setEntries(res.entries);
      setCurrentIdx(0);
    });

    return () => {
      cancelled = true;
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
    };
  }, [bookId]);

  const currentEntry = entries[currentIdx] ?? null;
  const isFlipping = flipState !== null;

  // Chuyển trang với hiệu ứng lật gáy 3D mượt (chống bấm dồn & tôn trọng prefers-reduced-motion)
  const goToPage = useCallback(
    (nextIdx: number, dir: 'next' | 'prev') => {
      if (nextIdx < 0 || nextIdx >= entries.length || nextIdx === currentIdx) return;
      if (flipTimerRef.current !== null) return;

      const prevMusicUrl = entries[currentIdx]?.music?.url ?? null;
      const nextMusicUrl = entries[nextIdx]?.music?.url ?? null;
      if (!nextMusicUrl) {
        setIsPlaying(false);
        setMusicStatus('');
      } else if (prevMusicUrl !== nextMusicUrl && !isPlaying) {
        setMusicStatus('Sẵn sàng phát');
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        setCurrentIdx(nextIdx);
        return;
      }

      const fromIdx = currentIdx;
      setFlipState({ fromIdx, toIdx: nextIdx, dir });
      setCurrentIdx(nextIdx);

      flipTimerRef.current = window.setTimeout(() => {
        flipTimerRef.current = null;
        setFlipState(null);
      }, 720);
    },
    [currentIdx, entries, isPlaying]
  );

  // Hỗ trợ phím mũi tên Trái / Phải để lật trang
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmDeleteEntry || showShareModal || flipTimerRef.current !== null) return;
      if (e.key === 'ArrowRight') {
        goToPage(currentIdx + 1, 'next');
      } else if (e.key === 'ArrowLeft') {
        goToPage(currentIdx - 1, 'prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDeleteEntry, showShareModal, currentIdx, goToPage]);

  const handleDownloadPng = async () => {
    if (!currentEntry || !book || isExporting) return;
    setIsExporting(true);
    try {
      await exportPageToPng(
        currentEntry.page,
        currentIdx + 1,
        `${book.title}-${currentEntry.senderName}`
      );
      onNotify(`Đã tải trang lưu bút của ${currentEntry.senderName} dạng PNG!`);
    } catch {
      onNotify('Không thể xuất ảnh PNG lúc này.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteEntry || isDeleting) return;
    setIsDeleting(true);
    const res = await deleteEntryForOwner(confirmDeleteEntry.id);
    setIsDeleting(false);
    if (!res.ok) {
      onNotify(res.error || 'Không thể xóa trang.');
      return;
    }
    const nextList = entries.filter((e) => e.id !== confirmDeleteEntry.id);
    setEntries(nextList);
    setCurrentIdx((idx) => Math.max(0, Math.min(idx, nextList.length - 1)));
    setConfirmDeleteEntry(null);
    setIsPlaying(false);
    onNotify('Đã xóa trang lưu bút khỏi cuốn sổ.');
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex items-center justify-center p-6">
        <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] px-8 py-6 text-center shadow-sm">
          <p className="font-handwriting text-2xl text-[#433A33]">
            Đang mở cuốn sổ lưu bút...
          </p>
        </div>
      </div>
    );
  }

  if (guardError || !book) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-lg p-7 text-center">
          <div className="w-12 h-12 rounded-full bg-[#DCECEE] text-[#2F6A85] flex items-center justify-center mx-auto mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-handwriting text-3xl font-semibold text-[#433A33]">
            Chỉ dành cho chủ sổ
          </h1>
          <p className="mt-2 text-sm text-[#6E6259]">
            {guardError ||
              'Bạn cần đăng nhập đúng tài khoản chủ sổ để đọc và quản lý các trang lưu bút.'}
          </p>
          <button
            type="button"
            onClick={onBackToShelf}
            className="mt-5 inline-flex items-center gap-2 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về Kệ lưu bút / Đăng nhập
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#DCECEE] flex flex-col overflow-x-clip">
      {/* Thanh trên cùng (tham chiếu 03 & 10) */}
      <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToShelf}
            title="Quay lại Kệ lưu bút"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-[#F2E4D9] text-[#433A33] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="hidden lg:inline-flex items-center gap-2 font-[Lora] text-lg font-medium text-[#433A33] shrink-0">
            <BookOpen className="w-4 h-4" />
            sổ lưu bút
          </span>
          <span className="hidden lg:inline-block h-5 w-px bg-[#E3D6CA]" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-script text-2xl sm:text-[26px] font-bold text-[#433A33] truncate leading-tight">
                {book.title}
              </h1>
              {(book.id.startsWith('book-example-') ||
                book.id.startsWith('book-summer') ||
                book.title.startsWith('Sổ ví dụ')) && (
                <span className="shrink-0 bg-[#F2E4D9] text-[#9C6F71] border border-[#E5D5C8] text-[10.5px] font-semibold px-2 py-0.5 rounded-full">
                  Sổ ví dụ tham khảo
                </span>
              )}
            </div>
            <p className="hidden sm:block text-[11px] text-[#84786E] truncate">
              {book.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToShelf}
            className="hidden sm:inline-flex items-center gap-1.5 bg-white hover:bg-[#F3ECE5] text-xs font-medium text-[#433A33] px-3 py-2 rounded-full border border-[#E2D6CA] cursor-pointer transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#84786E]" />
            Kệ lưu bút
          </button>
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs sm:text-sm font-medium px-3 sm:px-4 py-2 rounded-full shadow-xs cursor-pointer transition-colors"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chia sẻ / Mã QR</span>
          </button>
        </div>
      </header>

      {/* Nội dung chính: Đọc 1 trang đơn 3:4 ở giữa + Widget CD bên cạnh */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col items-center justify-center">
        {entries.length === 0 ? (
          <div className="max-w-md w-full bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-md p-8 text-center">
            <BookOpen className="w-10 h-10 text-[#65B2D6] mx-auto mb-3" />
            <h2 className="font-handwriting text-3xl font-semibold text-[#433A33]">
              Cuốn sổ vẫn đang chờ trang đầu tiên
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#84786E]">
              Hãy gửi link chia sẻ hoặc mã QR cho bạn bè để nhận những trang lưu bút
              xinh xắn đầu tiên nhé!
            </p>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="mt-5 inline-flex items-center gap-2 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Lấy link &amp; Mã QR ngay
            </button>
          </div>
        ) : (
          currentEntry && (
            <>
              <div className="w-full grid grid-cols-1 lg:grid-cols-[220px_auto_280px] gap-6 lg:gap-8 items-center justify-items-center">
                {/* Cột trái (Desktop): Thông tin người gửi & lời nhắn */}
                <div className="hidden lg:flex flex-col items-start text-left max-w-[210px] space-y-2.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5E737A]">
                    Những ngày đẹp được giữ lại
                  </span>
                  <h2 className="font-handwriting text-3xl font-semibold text-[#5B727A] leading-tight">
                    Gửi từ {currentEntry.senderName}
                  </h2>
                  {currentEntry.message && (
                    <p className="font-handwriting text-lg text-[#6E7E84] leading-snug">
                      “{currentEntry.message}”
                    </p>
                  )}
                  <p className="text-[11px] text-[#7A8B90]">
                    Ngày gửi: {formatViDate(currentEntry.createdAt)}
                  </p>
                  <Heart className="w-5 h-5 text-[#B88688] mt-1" />
                </div>

                {/* Cột giữa: 1 trang đơn 3:4 kèm gáy sổ nhẹ bên trái & hiệu ứng lật vở 3D */}
                <div className="flex flex-col items-center">
                  <p className="lg:hidden text-[11px] font-semibold uppercase tracking-wider text-[#5E737A] mb-2">
                    Trang gửi từ {currentEntry.senderName} ·{' '}
                    {formatViDate(currentEntry.createdAt)}
                  </p>

                  <div className="book-3d-stage relative">
                    {/* Lớp trang nền (dưới tờ đang lật) */}
                    {(() => {
                      const baseIdx = flipState
                        ? flipState.dir === 'next'
                          ? flipState.toIdx
                          : flipState.fromIdx
                        : currentIdx;
                      const baseEntry = entries[baseIdx] ?? currentEntry;
                      return (
                        <div className="relative rounded-[4px] shadow-[4px_4px_0_#FAF6F2,5px_5px_0_#DDD2C7,9px_9px_0_#F7F1EB,10px_10px_0_#D8CCC0,0_18px_38px_rgba(67,58,51,0.16)]">
                          {/* Gáy sách tinh tế ở cạnh trái trang đơn */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#433A33]/15 via-[#433A33]/5 to-transparent border-r border-[#433A33]/[0.06] z-20 rounded-l-[4px]"
                          />
                          <ScrapbookCanvas
                            page={baseEntry.page}
                            pageNumber={baseIdx + 1}
                            mode="preview"
                            zoom={100}
                            selectedId={null}
                            onSelect={() => {}}
                            onUpdateItem={() => {}}
                            onDeleteItem={() => {}}
                            onReorderItem={() => {}}
                            onDropCatalogAsset={() => {}}
                          />
                          {flipState && (
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-0 rounded-[4px] bg-gradient-to-t from-[#433A33]/[0.18] via-[#433A33]/[0.12] to-transparent z-20 ${
                                flipState.dir === 'next'
                                  ? 'animate-book-under-reveal'
                                  : 'animate-book-under-cover'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })()}

                    {/* Tờ giấy 3D lật hất từ mép dưới vòng lên trên */}
                    {flipState && (() => {
                      const leafIdx =
                        flipState.dir === 'next' ? flipState.fromIdx : flipState.toIdx;
                      const leafEntry = entries[leafIdx];
                      if (!leafEntry) return null;

                      return (
                        <div
                          key={`leaf-${flipState.dir}-${flipState.fromIdx}-${flipState.toIdx}`}
                          className={`book-leaf pointer-events-none absolute inset-0 z-30 ${
                            flipState.dir === 'next'
                              ? 'animate-book-flip-next'
                              : 'animate-book-flip-prev'
                          }`}
                        >
                          {/* Mặt trước tờ giấy kèm ánh cong & bóng mềm dọc mép lật */}
                          <div className="book-leaf-face absolute inset-0 rounded-[4px] shadow-[0_16px_32px_rgba(67,58,51,0.18)] overflow-hidden">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#433A33]/18 via-[#433A33]/6 to-transparent border-r border-[#433A33]/[0.08] z-20 rounded-l-[4px]"
                            />
                            <ScrapbookCanvas
                              page={leafEntry.page}
                              pageNumber={leafIdx + 1}
                              mode="preview"
                              zoom={100}
                              selectedId={null}
                              onSelect={() => {}}
                              onUpdateItem={() => {}}
                              onDeleteItem={() => {}}
                              onReorderItem={() => {}}
                              onDropCatalogAsset={() => {}}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-30 animate-book-leaf-sheen"
                            />
                          </div>

                          {/* Mặt sau tờ giấy (#F2E4D9 kèm bóng đổ dọc mép trên/dưới khi lật lên) */}
                          <div
                            aria-hidden="true"
                            className="book-leaf-back absolute inset-0 rounded-[4px] border border-[#DFD1C4] shadow-[0_14px_30px_rgba(67,58,51,0.16)] overflow-hidden"
                          >
                            <div className="absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-[#433A33]/18 via-[#433A33]/6 to-transparent" />
                            <div className="absolute inset-4 rounded border border-dashed border-[#433A33]/10" />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Cột phải (Desktop) / Dưới trang (Mobile): Widget Máy Phát Đĩa CD SoundCloud Nhỏ Gọn */}
                <div className="w-full max-w-[330px] lg:max-w-[280px] flex flex-col items-center lg:items-start">
                  <p className="hidden lg:block font-handwriting text-lg text-[#5E737A] mb-2 ml-1">
                    giai điệu của trang này
                  </p>

                  {currentEntry.music ? (
                    <div className="w-full bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_12px_30px_rgba(67,58,51,0.10)] p-3.5 sm:p-4 flex items-center gap-3.5">
                      <div className="shrink-0">
                        <CdDiscPlayer
                          key={currentEntry.music.url || currentEntry.id}
                          track={currentEntry.music}
                          size="sm"
                          isPlaying={isPlaying}
                          onTogglePlay={() => setIsPlaying((p) => !p)}
                          onWidgetPlayStateChange={setIsPlaying}
                          onStatusChange={setMusicStatus}
                        />
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col items-start">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#84786E]">
                          {isPlaying ? 'Đang phát' : 'Nhạc SoundCloud'}
                        </span>
                        <p className="mt-0.5 font-handwriting text-xl font-semibold text-[#433A33] leading-tight line-clamp-2">
                          {currentEntry.music.title}
                        </p>
                        <p className="text-[10.5px] text-[#84786E] mt-0.5 truncate w-full">
                          {musicStatus}
                        </p>

                        <button
                          type="button"
                          onClick={() => setIsPlaying((p) => !p)}
                          aria-label={isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc'}
                          className="mt-2.5 inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs font-medium px-3.5 py-1.5 rounded-full shadow-xs cursor-pointer transition-colors"
                        >
                          {isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Tạm dừng
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-white" />
                              Phát nhạc
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full bg-[#FAF6F2]/90 rounded-2xl border border-[#E5D9CE] px-4 py-3.5 flex items-center gap-3 text-xs text-[#84786E]">
                      <span className="w-9 h-9 rounded-full bg-[#DCECEE] text-[#5E737A] flex items-center justify-center shrink-0">
                        <Music className="w-4 h-4" />
                      </span>
                      <span>Trang lưu bút này chưa gắn bài hát SoundCloud.</span>
                    </div>
                  )}

                  <p className="hidden lg:block text-[11px] text-[#667D85] mt-2.5 ml-1">
                    Âm nhạc giúp mỗi kỷ niệm trở nên sống động hơn.
                  </p>
                </div>
              </div>

              {/* Thanh điều khiển phía dưới trang: Trang trước · Trang X / N · Trang sau + Tải PNG + Xóa trang */}
              <div className="mt-6 flex flex-col items-center gap-3 w-full max-w-md">
                <div className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-center bg-[#FAF6F2] rounded-full border border-[#E5D9CE] shadow-xs px-3 py-1.5 gap-3 text-xs sm:text-sm text-[#433A33]">
                  <button
                    type="button"
                    disabled={currentIdx === 0 || isFlipping}
                    onClick={() => goToPage(currentIdx - 1, 'prev')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-[#DCECEE]/70 disabled:opacity-35 font-medium cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Trang trước
                  </button>

                  <span className="font-semibold tabular-nums px-2">
                    Trang {currentIdx + 1} / {entries.length}
                  </span>

                  <button
                    type="button"
                    disabled={currentIdx >= entries.length - 1 || isFlipping}
                    onClick={() => goToPage(currentIdx + 1, 'next')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-[#DCECEE]/70 disabled:opacity-35 font-medium cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    Trang sau
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={isExporting || isFlipping}
                    onClick={() => void handleDownloadPng()}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 bg-[#FAF6F2] hover:bg-white disabled:opacity-60 text-xs sm:text-sm font-medium text-[#433A33] px-4 py-2.5 rounded-full border border-[#E2D6CA] shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#65B2D6]" />
                    {isExporting ? 'Đang tải PNG...' : 'Tải trang PNG'}
                  </button>

                  <button
                    type="button"
                    disabled={isFlipping}
                    onClick={() => setConfirmDeleteEntry(currentEntry)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 bg-[#FAF6F2] hover:bg-[#FCEAEA] disabled:opacity-50 text-xs sm:text-sm font-medium text-[#C45E5E] px-4 py-2.5 rounded-full border border-[#E8D5D5] shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    Xóa trang
                  </button>
                </div>
              </div>
            </>
          )
        )}
      </main>

      {/* Hộp thoại chia sẻ link & QR */}
      {showShareModal && (
        <ShareBookModal
          book={book}
          onClose={() => setShowShareModal(false)}
          onOpenShareLink={onOpenShareLink}
        />
      )}

      {/* Hộp thoại xác nhận trước khi xóa trang lưu bút */}
      {confirmDeleteEntry && (
        <div
          onClick={() => !isDeleting && setConfirmDeleteEntry(null)}
          className="fixed inset-0 z-50 bg-[#433A33]/35 backdrop-blur-[3px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-xl p-6 text-center"
          >
            <div className="w-11 h-11 rounded-full bg-[#FCEAEA] text-[#C45E5E] flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="font-handwriting text-3xl font-semibold text-[#433A33]">
              Xác nhận xóa trang?
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#6E6259]">
              Bạn có chắc muốn xóa trang lưu bút của{' '}
              <strong className="text-[#433A33]">{confirmDeleteEntry.senderName}</strong>{' '}
              khỏi cuốn sổ này không? Thao tác này không thể hoàn tác.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteEntry(null)}
                className="py-2.5 rounded-xl bg-white border border-[#E2D6CA] text-xs sm:text-sm font-medium text-[#433A33] hover:bg-[#F3ECE5] cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="py-2.5 rounded-xl bg-[#C45E5E] hover:bg-[#AF4E4E] disabled:opacity-60 text-white text-xs sm:text-sm font-medium cursor-pointer"
              >
                {isDeleting ? 'Đang xóa...' : 'Xóa trang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
