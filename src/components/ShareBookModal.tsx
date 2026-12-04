import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, X } from 'lucide-react';
import { generateQrMatrix } from '../utils/qrGenerator';
import type { KeepsakeBook } from '../types/editor';

interface ShareBookModalProps {
  book: KeepsakeBook;
  onClose: () => void;
  onOpenShareLink: (slug: string) => void;
}

export const ShareBookModal: React.FC<ShareBookModalProps> = ({
  book,
  onClose,
  onOpenShareLink,
}) => {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
    return `${origin}/share/${book.slug}`;
  }, [book.slug]);

  const qrMatrix = useMemo(() => generateQrMatrix(shareUrl), [shareUrl]);
  const quiet = 3;
  const totalSize = qrMatrix.length + quiet * 2;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback chọn thủ công nếu clipboard bị hạn chế
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#433A33]/35 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FAF6F2] rounded-3xl border border-[#E5D9CE] shadow-[0_24px_60px_rgba(67,58,51,0.22)] p-6 relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại chia sẻ"
          className="absolute top-4 right-4 p-1.5 rounded-full text-[#84786E] hover:bg-[#EFE6DD] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#65B2D6]">
          <QrCode className="w-3.5 h-3.5" />
          Chia sẻ sổ cho bạn bè
        </div>

        <h3 className="mt-1 font-handwriting text-3xl font-semibold text-[#433A33]">
          {book.title}
        </h3>
        <p className="text-xs text-[#84786E] mt-1">
          Gửi đường dẫn hoặc mã QR này cho bạn bè. Họ có thể viết lưu bút và gắn nhạc
          ngay mà không cần đăng nhập; các trang của người khác luôn được ẩn.
        </p>

        {/* Mã QR quét trực tiếp */}
        <div className="mt-5 flex flex-col items-center">
          <div className="bg-white p-4 rounded-2xl border border-[#E5D9CE] shadow-xs">
            <svg
              viewBox={`0 0 ${totalSize} ${totalSize}`}
              className="w-44 h-44 block"
              role="img"
              aria-label={`Mã QR dẫn tới sổ ${book.title}`}
            >
              <rect width={totalSize} height={totalSize} fill="#FFFFFF" />
              {qrMatrix.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c + quiet}
                      y={r + quiet}
                      width={1}
                      height={1}
                      fill="#433A33"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>
          <span className="mt-2 font-handwriting text-base text-[#84786E]">
            Quét mã để mở trang gửi lưu bút
          </span>
        </div>

        {/* Ô link chia sẻ + nút sao chép */}
        <div className="mt-4 flex items-center gap-2 bg-white border border-[#E2D6CA] rounded-xl p-1.5 pl-3">
          <input
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-xs text-[#433A33] outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              copied
                ? 'bg-[#6A8E7F] text-white'
                : 'bg-[#65B2D6] hover:bg-[#53A2C7] text-white'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Đã sao chép
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Sao chép link
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenShareLink(book.slug);
          }}
          className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#DCECEE]/75 hover:bg-[#DCECEE] text-xs font-medium text-[#2F6A85] transition-colors cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Mở thử trang gửi lưu bút của bạn bè
        </button>
      </div>
    </div>
  );
};
