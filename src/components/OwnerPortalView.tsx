import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Database,
  Eye,
  EyeOff,
  FolderHeart,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createBookForOwner,
  getActiveStorageBackend,
  getBooksByOwner,
  getCurrentOwner,
  signInOwner,
  signOutOwner,
  signUpOwner,
  type OwnerBookSummary,
} from '../data/storage';
import type { KeepsakeBook, OwnerAccount } from '../types/editor';
import { ScrapbookCanvas } from './ScrapbookCanvas';
import { ShareBookModal } from './ShareBookModal';

interface OwnerPortalViewProps {
  onNavigateSolo: () => void;
  onOpenShareLink: (slug: string) => void;
  onOpenReader: (bookId: string) => void;
  onNotify: (msg: string) => void;
}

const BOOK_THEMES = [
  { id: 'icy', label: 'Xanh băng pastel', color: '#DCECEE' },
  { id: 'cream', label: 'Kem ấm dịu', color: '#EFE6DE' },
  { id: 'blush', label: 'Hồng phấn nhẹ', color: '#F2E2E4' },
];

const isExampleBook = (book: Pick<KeepsakeBook, 'id' | 'title'>) =>
  book.id.startsWith('book-example-') ||
  book.id.startsWith('book-summer') ||
  book.title.startsWith('Sổ ví dụ');

export const OwnerPortalView: React.FC<OwnerPortalViewProps> = ({
  onNavigateSolo,
  onOpenShareLink,
  onOpenReader,
  onNotify,
}) => {
  const [owner, setOwner] = useState<OwnerAccount | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [books, setBooks] = useState<OwnerBookSummary[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [shareBook, setShareBook] = useState<KeepsakeBook | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newThemeColor, setNewThemeColor] = useState(BOOK_THEMES[0].color);

  useEffect(() => {
    let cancelled = false;
    void getCurrentOwner().then((current) => {
      if (!cancelled) {
        setOwner(current);
        setCheckingSession(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!owner) {
      setBooks([]);
      return;
    }
    let cancelled = false;
    setLoadingBooks(true);
    void getBooksByOwner(owner.id).then((list) => {
      if (!cancelled) {
        setBooks(list);
        setLoadingBooks(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  const totalEntries = useMemo(() => {
    return books.reduce((sum, b) => sum + b.entryCount, 0);
  }, [books]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    if (!emailInput.trim() || !passwordInput) {
      setAuthError('Vui lòng nhập đầy đủ địa chỉ email và mật khẩu.');
      return;
    }
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      if (authTab === 'signin') {
        const res = await signInOwner(emailInput, passwordInput);
        if (!res.ok) {
          setAuthError(res.error);
          return;
        }
        setOwner(res.owner);
        onNotify(`Chào mừng ${res.owner.name} quay lại kệ lưu bút!`);
      } else {
        const res = await signUpOwner(nameInput, emailInput, passwordInput);
        if (!res.ok) {
          setAuthError(res.error);
          return;
        }
        setOwner(res.owner);
        onNotify('Tạo tài khoản chủ sổ thành công!');
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!owner) return;
    if (!newTitle.trim()) {
      onNotify('Vui lòng nhập tên cuốn sổ mới.');
      return;
    }
    const created = await createBookForOwner(owner, {
      title: newTitle,
      subtitle: newSubtitle,
      backdropColor: newThemeColor,
    });
    setNewTitle('');
    setNewSubtitle('');
    setShowCreateModal(false);
    setBooks((prev) => [created, ...prev]);
    setShareBook(created);
    onNotify(`Đã tạo cuốn sổ "${created.title}"!`);
  };

  if (checkingSession) {
    return (
      <div className="min-h-dvh bg-[#DCECEE] flex items-center justify-center p-6">
        <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] px-8 py-6 text-center shadow-sm">
          <p className="font-handwriting text-2xl text-[#433A33]">
            Đang kiểm tra phiên đăng nhập...
          </p>
        </div>
      </div>
    );
  }

  // Màn hình Đăng nhập / Đăng ký chủ sổ kèm Xem trước Kệ lưu bút (khớp ảnh 07 · Owner sign-in & dashboard)
  if (!owner) {
    const promptSignIn = () => {
      const emailEl = document.getElementById('owner-email') as HTMLInputElement | null;
      emailEl?.focus();
      onNotify('Vui lòng đăng nhập hoặc đăng ký tài khoản chủ sổ để mở & quản lý sổ.');
    };

    const previewBooks = [
      {
        id: 'preview-1',
        title: 'Sổ ví dụ · Mùa hè còn mãi.',
        meta: '9 trang mẫu · Những khoảnh khắc nắng vàng để bạn xem thử',
        bg: '#DCECEE',
      },
    ];

    return (
      <div className="min-h-dvh bg-[#DCECEE] flex flex-col">
        <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#F2E4D9] text-[#433A33] border border-[#E5D5C8]">
              <BookOpen className="w-4 h-4" />
            </span>
            <span className="font-[Lora] text-lg font-medium text-[#433A33]">
              sổ lưu bút
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <span className="hidden md:inline text-xs text-[#84786E]">
              Ngôi nhà lưu giữ những người thương &amp; kỷ niệm đẹp.
            </span>
            <button
              type="button"
              onClick={onNavigateSolo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F6A85] bg-[#DCECEE]/70 hover:bg-[#DCECEE] px-3 py-1.5 rounded-full cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Trình tạo tự do
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-9 flex flex-col justify-between gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-7 xl:gap-10 items-start">
            {/* Cột trái: Tiêu đề + Thẻ Đăng nhập / Đăng ký */}
            <div>
              <h1 className="font-script text-4xl sm:text-5xl font-bold text-[#433A33] leading-tight">
                Lưu giữ những ngày đẹp.
              </h1>
              <p className="text-xs text-[#5E737A] mt-1 mb-4">
                Đăng nhập để cất giữ tất cả ở một góc thật đặc biệt.
              </p>

              <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_14px_38px_rgba(67,58,51,0.10)] p-5 sm:p-6">
                <div className="grid grid-cols-2 bg-[#EFE7DF] p-1 rounded-full mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signin');
                      setAuthError(null);
                    }}
                    className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      authTab === 'signin'
                        ? 'bg-white text-[#433A33] shadow-xs'
                        : 'text-[#84786E]'
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setAuthError(null);
                    }}
                    className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      authTab === 'signup'
                        ? 'bg-white text-[#433A33] shadow-xs'
                        : 'text-[#84786E]'
                    }`}
                  >
                    Đăng ký
                  </button>
                </div>

                <h2 className="font-handwriting text-3xl font-semibold text-[#433A33] leading-none">
                  {authTab === 'signin' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới'}
                </h2>
                <p className="text-xs text-[#84786E] mt-1">
                  {authTab === 'signin'
                    ? 'Bộ sưu tập nhỏ của bạn đang chờ.'
                    : 'Mở kệ sổ riêng để nhận trang lưu bút từ bạn bè.'}
                </p>

                <form onSubmit={(e) => void handleAuthSubmit(e)} className="mt-4 space-y-3">
                  {authTab === 'signup' && (
                    <div>
                      <label
                        htmlFor="owner-name"
                        className="block text-[11px] font-medium text-[#433A33] mb-1"
                      >
                        Tên của bạn
                      </label>
                      <input
                        id="owner-name"
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="VD: Minh Anh"
                        className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="owner-email"
                      className="block text-[11px] font-medium text-[#433A33] mb-1"
                    >
                      Địa chỉ email
                    </label>
                    <input
                      id="owner-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="minhanh@example.com"
                      className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="owner-pass"
                      className="block text-[11px] font-medium text-[#433A33] mb-1"
                    >
                      Mật khẩu
                    </label>
                    <div className="flex items-center bg-white border border-[#E2D6CA] focus-within:border-[#65B2D6] rounded-xl px-3.5 py-2.5">
                      <input
                        id="owner-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="••••••"
                        className="flex-1 bg-transparent text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="text-xs text-[#84786E] hover:text-[#433A33] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {showPassword ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Ẩn
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Hiện
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <label className="inline-flex items-center gap-1.5 text-[#6E6259] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="accent-[#65B2D6] rounded"
                      />
                      Ghi nhớ đăng nhập
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onNotify(
                          'Nếu quên thông tin đăng nhập, bạn có thể tạo tài khoản chủ sổ mới ở thẻ Đăng ký.'
                        )
                      }
                      className="text-[#2F6A85] hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  {authError && (
                    <p className="text-xs text-[#C45E5E] bg-[#FCEAEA] px-3 py-2 rounded-xl">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-xl shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {authTab === 'signin' ? (
                      <>
                        Đăng nhập <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        Tạo tài khoản
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4 pt-3.5 border-t border-[#EAE0D7] text-center">
                  <p className="text-[11px] text-[#84786E]">
                    {authTab === 'signin' ? 'Lần đầu ghé thăm?' : 'Đã có tài khoản?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab(authTab === 'signin' ? 'signup' : 'signin');
                        setAuthError(null);
                      }}
                      className="font-medium text-[#2F6A85] hover:underline cursor-pointer"
                    >
                      {authTab === 'signin' ? 'Tạo tài khoản mới' : 'Quay lại đăng nhập'}
                    </button>
                  </p>
                </div>
              </div>
            </div>

            {/* Cột phải: Xem trước Kệ lưu bút (khớp ảnh 07) */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5E737A]">
                    Không gian của bạn · Xem trước kệ sổ
                  </p>
                  <h2 className="font-script text-4xl sm:text-5xl font-bold text-[#433A33] leading-tight">
                    Kệ lưu bút của bạn
                  </h2>
                  <p className="text-xs text-[#5E737A]">
                    2 cuốn sổ · 28 lưu bút đáng yêu · Tất cả thuộc về riêng bạn
                  </p>
                </div>

                <button
                  type="button"
                  onClick={promptSignIn}
                  className="inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs font-medium px-4 py-2 rounded-full shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tạo sổ mới
                </button>
              </div>

              {/* 1 thẻ xem trước sổ ví dụ + lời mời tạo sổ mới */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {previewBooks.map((pb) => (
                  <div
                    key={pb.id}
                    className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_8px_24px_rgba(67,58,51,0.06)] p-3.5 flex flex-col justify-between"
                  >
                    <div>
                      <div
                        style={{ backgroundColor: pb.bg }}
                        className="h-44 rounded-2xl overflow-hidden flex items-center justify-center relative border border-[#E7DDD4]"
                      >
                        <span className="absolute top-2.5 left-2.5 bg-[#FAF6F2]/95 text-[#9C6F71] border border-[#E5D5C8] text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full shadow-2xs">
                          Sổ ví dụ · Tham khảo
                        </span>
                        <img
                          src="/assets/covers/summer-preview.png"
                          alt={pb.title}
                          className="h-36 w-auto rounded-[2px] shadow-[0_10px_22px_rgba(67,58,51,0.16)] rotate-[2deg] select-none pointer-events-none"
                        />
                      </div>

                      <div className="mt-3 px-1">
                        <h3 className="font-script text-[26px] font-bold text-[#433A33] leading-tight">
                          {pb.title}
                        </h3>
                        <p className="text-[11px] text-[#84786E] mt-0.5">{pb.meta}</p>
                      </div>
                    </div>

                    <div className="mt-3.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={promptSignIn}
                        className="bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs font-medium py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        Mở sổ <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={promptSignIn}
                        className="bg-white hover:bg-[#F3ECE5] text-[#433A33] text-xs font-medium py-2 px-2.5 rounded-xl border border-[#E2D6CA] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors truncate"
                      >
                        Sao chép link / QR
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={promptSignIn}
                  className="bg-[#FAF6F2]/75 hover:bg-[#FAF6F2] rounded-3xl border-2 border-dashed border-[#C7DCE3] p-6 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors min-h-[260px]"
                >
                  <span className="w-11 h-11 rounded-full bg-[#DCECEE] text-[#2F6A85] flex items-center justify-center">
                    <Plus className="w-5 h-5" />
                  </span>
                  <span className="font-handwriting text-2xl font-semibold text-[#433A33]">
                    Tạo cuốn sổ của riêng bạn
                  </span>
                  <span className="text-xs text-[#84786E] max-w-[210px]">
                    Đăng ký hoặc đăng nhập bên cạnh để tạo cuốn sổ lưu bút thật gửi cho bạn bè.
                  </span>
                </button>
              </div>

              {/* Thẻ ghi chú dưới (Good memories are better together) */}
              <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] p-4 sm:p-5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F2E4D9] text-[#433A33] flex items-center justify-center shrink-0 mt-0.5">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-handwriting text-2xl font-semibold text-[#433A33] leading-tight">
                    Kỷ niệm đẹp luôn tuyệt hơn khi sẻ chia cùng nhau.
                  </h3>
                  <p className="text-xs text-[#84786E] mt-1">
                    Chia sẻ link cuốn sổ hoặc mã QR để thu thập ảnh kỷ niệm, nét vẽ tay
                    và những lời nhắn nhỏ.
                  </p>
                  <p className="text-xs text-[#84786E] mt-0.5">
                    Bạn bè có thể tự thêm một trang mà không cần đăng nhập. Chỉ riêng bạn
                    mới đọc được toàn bộ cuốn sổ.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Dòng chữ viết tay cuối trang giống ref 07 */}
          <footer className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 font-handwriting text-base text-[#5E737A]">
            <span>Làm riêng cho những ký ức bạn chẳng muốn đánh mất.</span>
            <span>Riêng tư mặc định. Trọn vẹn chân thành.</span>
          </footer>
        </main>
      </div>
    );
  }

  const storageMode = getActiveStorageBackend();

  // Màn hình Kệ lưu bút của bạn (Owner Dashboard — tham chiếu 07)
  return (
    <div className="min-h-dvh bg-[#DCECEE] flex flex-col">
      <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#F2E4D9] text-[#433A33] border border-[#E5D5C8] shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <span className="font-[Lora] text-lg font-medium text-[#433A33] hidden sm:inline">
            sổ lưu bút
          </span>
          <span className="hidden sm:inline-block h-5 w-px bg-[#E3D6CA]" />
          <span className="text-xs sm:text-sm text-[#6E6259] truncate">
            Xin chào, <strong className="text-[#433A33]">{owner.name}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onNavigateSolo}
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#2F6A85] bg-[#DCECEE]/65 hover:bg-[#DCECEE] px-3 py-1.5 rounded-full cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Trình tạo tự do
          </button>

          <button
            type="button"
            onClick={() => {
              void signOutOwner().then(() => {
                setOwner(null);
                setEmailInput('');
                setPasswordInput('');
                setAuthError(null);
              });
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#84786E] hover:text-[#C45E5E] px-2.5 py-1.5 rounded-lg hover:bg-[#FCEAEA]/60 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs sm:text-sm font-medium px-3.5 sm:px-4 py-2 rounded-full shadow-xs cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo sổ mới</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-9 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E737A]">
              Không gian riêng của bạn
            </p>
            <h1 className="font-script text-4xl sm:text-5xl font-bold text-[#433A33] leading-tight">
              Kệ lưu bút của bạn
            </h1>
            <p className="text-xs sm:text-sm text-[#5E737A] mt-0.5">
              {books.length} cuốn sổ · {totalEntries} lưu bút đã nhận · Tất cả thuộc về
              riêng bạn
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2F6A85] bg-white/80 px-3 py-1.5 rounded-full border border-white self-start sm:self-auto">
            <Database className="w-3.5 h-3.5 text-[#65B2D6]" />
            {storageMode === 'sqlite-api'
              ? 'Lưu trữ liên tục: SQLite API (không ngủ đông)'
              : 'Lưu trữ cục bộ trình duyệt (Static)'}
          </span>
        </div>

        {/* Lưới danh sách cuốn sổ */}
        {loadingBooks ? (
          <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] p-8 text-center text-sm text-[#84786E]">
            Đang tải danh sách cuốn sổ...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {books.map((b) => {
              const hasCustomCover = Boolean(b.coverPage && b.id !== 'book-summer' && b.id !== 'book-letters');
              const isExample = isExampleBook(b);

              return (
                <article
                  key={b.id}
                  className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_10px_28px_rgba(67,58,51,0.08)] p-4 flex flex-col justify-between"
                >
                  <div>
                    {/* Bìa xem trước thu nhỏ */}
                    <div
                      onClick={() => onOpenReader(b.id)}
                      style={{ backgroundColor: b.backdropColor }}
                      className="h-44 rounded-2xl overflow-hidden flex items-center justify-center relative border border-[#E7DDD4] cursor-pointer group"
                    >
                      {hasCustomCover && b.coverPage ? (
                        <div className="scale-[0.42] sm:scale-[0.34] lg:scale-[0.29] xl:scale-[0.27] rotate-[2deg] origin-center pointer-events-none select-none transition-transform group-hover:scale-[0.44] sm:group-hover:scale-[0.36] lg:group-hover:scale-[0.31] xl:group-hover:scale-[0.29]">
                          <ScrapbookCanvas
                            page={b.coverPage}
                            pageNumber={1}
                            mode="preview"
                            zoom={100}
                            selectedId={null}
                            onSelect={() => {}}
                            onUpdateItem={() => {}}
                            onDeleteItem={() => {}}
                            onReorderItem={() => {}}
                            onDropCatalogAsset={() => {}}
                          />
                        </div>
                      ) : (
                        <img
                          src="/assets/covers/summer-preview.png"
                          alt={b.title}
                          className="h-36 w-auto rounded-[2px] shadow-[0_10px_22px_rgba(67,58,51,0.16)] rotate-[2deg] select-none pointer-events-none transition-transform group-hover:scale-105"
                        />
                      )}
                      {isExample && (
                        <span className="absolute top-2.5 left-2.5 bg-[#FAF6F2]/95 text-[#9C6F71] border border-[#E5D5C8] text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full shadow-2xs">
                          Sổ ví dụ · Tham khảo
                        </span>
                      )}
                      <span className="absolute top-2.5 right-2.5 bg-white/90 text-[#2F6A85] text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-2xs">
                        {b.entryCount} lưu bút
                      </span>
                    </div>

                    <div className="mt-3.5 px-1">
                      {isExample && (
                        <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[#9C6F71] bg-[#F2E4D9]/85 px-2 py-0.5 rounded-full mb-1">
                          Sổ ví dụ tham khảo
                        </span>
                      )}
                      <h2 className="font-script text-[26px] font-bold text-[#433A33] leading-tight">
                        {b.title}
                      </h2>
                      <p className="text-xs text-[#84786E] mt-1 line-clamp-2">
                        {b.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#EDE3DA] grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenReader(b.id)}
                      className="bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs font-medium py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Mở sổ để đọc</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareBook(b)}
                      className="bg-white hover:bg-[#F3ECE5] text-[#433A33] text-xs font-medium py-2.5 px-3 rounded-xl border border-[#E2D6CA] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#65B2D6]" />
                      <span className="truncate">Sao chép link / Mã QR</span>
                    </button>
                  </div>
                </article>
              );
            })}

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="bg-[#FAF6F2]/75 hover:bg-[#FAF6F2] rounded-3xl border-2 border-dashed border-[#C7DCE3] p-6 flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer transition-colors min-h-[280px]"
            >
              <span className="w-12 h-12 rounded-full bg-[#DCECEE] text-[#2F6A85] flex items-center justify-center">
                <Plus className="w-6 h-6" />
              </span>
              <span className="font-handwriting text-3xl font-semibold text-[#433A33]">
                Tạo cuốn sổ của riêng bạn
              </span>
              <span className="text-xs text-[#84786E] max-w-[230px]">
                Đặt tên cuốn sổ mới để nhận link chia sẻ và mã QR gửi cho bạn bè viết lưu bút.
              </span>
            </button>
          </div>
        )}

        {/* Thẻ ghi chú cuối trang */}
        <div className="bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] p-5 flex items-start gap-3.5">
          <span className="w-9 h-9 rounded-xl bg-[#F2E4D9] text-[#433A33] flex items-center justify-center shrink-0">
            <FolderHeart className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-handwriting text-2xl font-semibold text-[#433A33]">
              Kỷ niệm đẹp luôn tuyệt hơn khi sẻ chia cùng nhau.
            </h3>
            <p className="text-xs text-[#84786E] mt-0.5">
              Chia sẻ link cuốn sổ hoặc mã QR để thu thập ảnh, nét vẽ tay và những lời chúc
              nhỏ. Bạn bè không cần đăng nhập; chỉ mình bạn mới mở đọc được từng trang lưu
              bút.
            </p>
          </div>
        </div>
      </main>

      {/* Modal "+ Tạo sổ mới" */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-[#433A33]/35 backdrop-blur-[3px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-xl p-6 relative"
          >
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              aria-label="Đóng"
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[#EFE6DD] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="font-handwriting text-3xl font-semibold text-[#433A33]">
              Tạo cuốn sổ lưu bút mới
            </h2>
            <p className="text-xs text-[#84786E] mt-0.5">
              Đặt tên cuốn sổ để nhận link chia sẻ và mã QR gửi cho bạn bè.
            </p>

            <form onSubmit={(e) => void handleCreateBook(e)} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="new-book-title"
                  className="block text-xs font-medium text-[#433A33] mb-1"
                >
                  Tên cuốn sổ
                </label>
                <input
                  id="new-book-title"
                  type="text"
                  required
                  maxLength={50}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="VD: Kỷ yếu lớp 12A1"
                  className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-book-sub"
                  className="block text-xs font-medium text-[#433A33] mb-1"
                >
                  Mô tả ngắn
                </label>
                <input
                  id="new-book-sub"
                  type="text"
                  maxLength={90}
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="VD: Lưu giữ những ngày thanh xuân bên nhau"
                  className="w-full bg-white border border-[#E2D6CA] focus:border-[#65B2D6] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-[#433A33] mb-1.5">
                  Màu nền thẻ sổ
                </p>
                <div className="flex items-center gap-2.5">
                  {BOOK_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNewThemeColor(t.color)}
                      style={{ backgroundColor: t.color }}
                      className={`flex-1 py-2 px-2 rounded-xl border text-[11px] font-medium text-[#433A33] cursor-pointer ${
                        newThemeColor === t.color
                          ? 'border-[#65B2D6] ring-2 ring-[#65B2D6]/25'
                          : 'border-[#E2D6CA]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-sm font-medium py-2.5 rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                Tạo sổ &amp; Lấy link chia sẻ →
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Chia sẻ Link & Mã QR */}
      {shareBook && (
        <ShareBookModal
          book={shareBook}
          onClose={() => setShareBook(null)}
          onOpenShareLink={onOpenShareLink}
        />
      )}
    </div>
  );
};
