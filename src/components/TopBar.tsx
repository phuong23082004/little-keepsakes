import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  Eye,
  FolderHeart,
  HelpCircle,
  Pencil,
} from 'lucide-react';
import type { EditorMode } from '../types/editor';

interface TopBarProps {
  bookTitle: string;
  onChangeBookTitle: (title: string) => void;
  mode: EditorMode;
  onChangeMode: (mode: EditorMode) => void;
  onExportPng: () => void;
  isExporting: boolean;
  onOpenMusicModal: () => void;
  onNavigateOwner: () => void;
  onShowHelp: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  bookTitle,
  onChangeBookTitle,
  mode,
  onChangeMode,
  onExportPng,
  isExporting,
  onOpenMusicModal,
  onNavigateOwner,
  onShowHelp,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);

  return (
    <header className="h-14 sm:h-16 bg-[#FAF6F2] border-b border-[#E8DDD3] px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-30">
      {/* Trái: Logo Sổ Lưu Bút + Tên sổ */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onChangeMode('edit')}
          className="flex items-center gap-2 text-[#433A33] hover:opacity-80 transition-opacity cursor-pointer shrink-0"
          title="Sổ lưu bút"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#F2E4D9] text-[#433A33] border border-[#E5D5C8]">
            <BookOpen className="w-4 h-4" />
          </span>
          <span className="hidden lg:inline font-[Lora] text-lg font-medium tracking-tight text-[#433A33]">
            sổ lưu bút
          </span>
        </button>

        <span className="hidden lg:inline-block h-5 w-px bg-[#E3D6CA]" />

        <div className="min-w-0 flex flex-col">
          {editingTitle ? (
            <input
              autoFocus
              type="text"
              value={bookTitle}
              maxLength={40}
              onChange={(e) => onChangeBookTitle(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  setEditingTitle(false);
                }
              }}
              className="font-handwriting lg:font-sans text-lg lg:text-sm font-medium bg-white px-2 py-0.5 rounded border border-[#65B2D6] outline-none w-36 sm:w-48"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Nhấn để đổi tên sổ"
              className="text-left truncate font-handwriting lg:font-sans text-xl lg:text-sm font-semibold lg:font-medium text-[#433A33] hover:text-[#65B2D6] transition-colors cursor-pointer"
            >
              {bookTitle || 'Chưa đặt tên sổ'}
            </button>
          )}
          <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-[#84786E]">
            <Check className="w-3 h-3 text-[#6A8E7F]" />
            Đã lưu mọi thay đổi
          </span>
        </div>
      </div>

      {/* Giữa: Nút chuyển chế độ Chỉnh sửa / Xem trước */}
      <div
        role="group"
        aria-label="Chế độ trang"
        className="inline-flex items-center bg-[#EFE7DF] p-1 rounded-full border border-[#E5D9CE] shrink-0"
      >
        <button
          type="button"
          onClick={() => onChangeMode('edit')}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
            mode === 'edit'
              ? 'bg-white text-[#433A33] shadow-xs'
              : 'text-[#84786E] hover:text-[#433A33]'
          }`}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Chỉnh sửa</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeMode('preview')}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
            mode === 'preview'
              ? 'bg-white text-[#433A33] shadow-xs'
              : 'text-[#84786E] hover:text-[#433A33]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Xem trước</span>
        </button>
      </div>

      {/* Phải: Kệ lưu bút (Luồng 3) + Hướng dẫn + Xuất PNG + Hoàn tất & Gắn nhạc */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onNavigateOwner}
          title="Đăng nhập / Quản lý kệ lưu bút của bạn"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F6A85] bg-[#DCECEE]/75 hover:bg-[#DCECEE] px-2.5 sm:px-3 py-1.5 rounded-full transition-colors cursor-pointer"
        >
          <FolderHeart className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Kệ lưu bút</span>
        </button>

        <button
          type="button"
          onClick={onShowHelp}
          title="Hướng dẫn nhanh"
          className="hidden xl:inline-flex items-center gap-1 text-xs font-medium text-[#84786E] hover:text-[#433A33] px-2 py-1.5 rounded-lg hover:bg-[#F2E4D9]/70 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Hướng dẫn
        </button>

        <button
          type="button"
          disabled={isExporting}
          onClick={onExportPng}
          title="Tải trang hiện tại thành ảnh PNG"
          className="inline-flex items-center gap-1 bg-white hover:bg-[#F3ECE5] disabled:opacity-60 text-[#433A33] text-xs font-medium px-2.5 sm:px-3 py-2 rounded-full border border-[#E2D6CA] transition-colors cursor-pointer disabled:cursor-wait"
        >
          <Download className="w-3.5 h-3.5 text-[#65B2D6]" />
          <span className="hidden sm:inline">
            {isExporting ? 'Đang xuất...' : 'Xuất PNG'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenMusicModal}
          className="inline-flex items-center gap-1.5 bg-[#65B2D6] hover:bg-[#53A2C7] active:scale-[0.99] text-white text-xs sm:text-sm font-medium px-3 sm:px-4 py-2 rounded-full shadow-xs transition-all cursor-pointer"
        >
          <span className="hidden sm:inline">Hoàn tất &amp; Gắn nhạc</span>
          <span className="sm:hidden">Gắn nhạc</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
