import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Disc3,
  ImagePlus,
  Music,
  Pause,
  Play,
  X,
} from 'lucide-react';
import type { SoundCloudTrack } from '../types/editor';

export const DEFAULT_SOUNDCLOUD_URL =
  'https://soundcloud.com/lofi-girl-328882353/1-am-study-session';

const DEFAULT_DISC_COVER = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#DCECEE"/>
        <stop offset="55%" stop-color="#F2E4D9"/>
        <stop offset="100%" stop-color="#9BC9DC"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#g)"/>
    <circle cx="145" cy="52" r="24" fill="#FFF7DF" opacity="0.85"/>
    <path d="M0 125 Q60 108 115 125 T200 122 L200 200 L0 200 Z" fill="#65B2D6" opacity="0.55"/>
    <path d="M0 155 Q70 142 135 155 T200 150 L200 200 L0 200 Z" fill="#E6CDB9" opacity="0.9"/>
  </svg>`
)}`;

declare global {
  interface Window {
    SC?: {
      Widget: ((iframe: HTMLIFrameElement) => {
        play: () => void;
        pause: () => void;
        bind: (event: string, cb: () => void) => void;
        getCurrentSound?: (cb: (sound: { title?: string } | null) => void) => void;
      }) & {
        Events: {
          READY: string;
          PLAY: string;
          PAUSE: string;
          FINISH: string;
        };
      };
    };
  }
}

let scScriptPromise: Promise<void> | null = null;
function loadSoundCloudWidgetApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.SC?.Widget) return Promise.resolve();
  if (scScriptPromise) return scScriptPromise;
  scScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://w.soundcloud.com/player/api.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
  return scScriptPromise;
}

export function isValidSoundCloudUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return false;
  return /^(https?:\/\/)?(www\.|m\.|on\.)?soundcloud\.com\/.+/i.test(clean);
}

function normalizeSoundCloudUrl(url: string): string {
  const clean = url.trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

interface CdDiscPlayerProps {
  track: SoundCloudTrack;
  size?: 'sm' | 'md';
  isPlaying: boolean;
  onTogglePlay: () => void;
  onWidgetPlayStateChange?: (playing: boolean) => void;
  onStatusChange?: (status: string) => void;
}

/**
 * Máy phát đĩa CD vuông tối giản kèm đĩa tròn quay chậm, cần gạt đĩa và SoundCloud Widget API
 */
export const CdDiscPlayer: React.FC<CdDiscPlayerProps> = ({
  track,
  size = 'md',
  isPlaying,
  onTogglePlay,
  onWidgetPlayStateChange,
  onStatusChange,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const widgetRef = useRef<ReturnType<NonNullable<typeof window.SC>['Widget']> | null>(
    null
  );
  const widgetReadyRef = useRef(false);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const normalizedUrl = useMemo(() => normalizeSoundCloudUrl(track.url), [track.url]);
  const validUrl = useMemo(() => isValidSoundCloudUrl(normalizedUrl), [normalizedUrl]);

  const embedSrc = useMemo(() => {
    if (!validUrl) return '';
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(
      normalizedUrl
    )}&color=%2365B2D6&auto_play=false&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false`;
  }, [normalizedUrl, validUrl]);

  // Kết nối SoundCloud Widget API khi URL thay đổi
  useEffect(() => {
    widgetReadyRef.current = false;
    widgetRef.current = null;
    if (!validUrl || !iframeRef.current) {
      onStatusChange?.(
        track.url.trim()
          ? 'Đường dẫn chưa đúng định dạng soundcloud.com/...'
          : 'Chưa gắn đường dẫn SoundCloud'
      );
      return;
    }

    let cancelled = false;
    onStatusChange?.('Đang kết nối trình phát SoundCloud...');

    void loadSoundCloudWidgetApi().then(() => {
      if (cancelled || !iframeRef.current || !window.SC?.Widget) return;
      try {
        const widget = window.SC.Widget(iframeRef.current);
        widgetRef.current = widget;
        widget.bind(window.SC.Widget.Events.READY, () => {
          if (cancelled) return;
          widgetReadyRef.current = true;
          onStatusChange?.('Sẵn sàng phát từ SoundCloud');
          if (isPlayingRef.current) {
            widget.play();
          }
        });
        widget.bind(window.SC.Widget.Events.PLAY, () => {
          if (!cancelled) {
            onWidgetPlayStateChange?.(true);
            onStatusChange?.('Đang phát từ SoundCloud');
          }
        });
        widget.bind(window.SC.Widget.Events.PAUSE, () => {
          if (!cancelled) {
            onWidgetPlayStateChange?.(false);
            onStatusChange?.('Đã tạm dừng');
          }
        });
        widget.bind(window.SC.Widget.Events.FINISH, () => {
          if (!cancelled) {
            onWidgetPlayStateChange?.(false);
            onStatusChange?.('Đã phát hết bài');
          }
        });
      } catch {
        onStatusChange?.('Chế độ xem trước đĩa CD (chưa tải được trình phát)');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [embedSrc, validUrl]);

  // Đồng bộ lệnh Phát / Tạm dừng xuống iframe SoundCloud
  useEffect(() => {
    if (!validUrl) return;
    if (widgetRef.current && widgetReadyRef.current) {
      if (isPlaying) widgetRef.current.play();
      else widgetRef.current.pause();
    } else if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ method: isPlaying ? 'play' : 'pause' }),
        'https://w.soundcloud.com'
      );
    }
  }, [isPlaying, validUrl]);

  const boxSize = size === 'sm' ? 'w-36 h-36 p-3 rounded-2xl' : 'w-52 h-52 sm:w-56 sm:h-56 p-4 rounded-3xl';
  const discSize = size === 'sm' ? 'w-24 h-24' : 'w-36 h-36 sm:w-40 sm:h-40';
  const coverSize = size === 'sm' ? 'w-11 h-11' : 'w-16 h-16 sm:w-20 sm:h-20';
  const holeSize = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';

  return (
    <div className="relative inline-flex flex-col items-center">
      {/* Thân máy phát đĩa CD vuông bo góc màu trắng tối giản */}
      <button
        type="button"
        onClick={onTogglePlay}
        title={isPlaying ? 'Nhấn để tạm dừng' : 'Nhấn để phát thử'}
        className={`relative ${boxSize} bg-white border border-[#EAE1D8] shadow-[0_14px_34px_rgba(67,58,51,0.10)] flex items-center justify-center cursor-pointer group transition-transform active:scale-[0.99]`}
      >
        {/* Khe loa trang trí góc trên trái */}
        <div className="pointer-events-none absolute top-3 left-3.5 flex flex-col gap-[3px]">
          <span className="w-5 h-[1.5px] rounded-full bg-[#D8D0C8]" />
          <span className="w-5 h-[1.5px] rounded-full bg-[#D8D0C8]" />
          <span className="w-5 h-[1.5px] rounded-full bg-[#D8D0C8]" />
          <span className="w-3.5 h-[1.5px] rounded-full bg-[#D8D0C8]" />
        </div>

        {/* Đĩa CD tròn quay chậm */}
        <div
          style={{
            animationPlayState: isPlaying ? 'running' : 'paused',
            background:
              'conic-gradient(from 35deg, #ECEFF1, #DDE4E8, #F7F8FA, #CFD9DF, #ECEFF1, #DCE6EC, #F8F9FA, #D7E0E6, #ECEFF1)',
          }}
          className={`cd-spinning relative ${discSize} rounded-full shadow-[inset_0_0_0_1px_rgba(132,120,110,0.18),0_6px_16px_rgba(67,58,51,0.12)] flex items-center justify-center`}
        >
          {/* Vòng rãnh CD tinh tế */}
          <div className="pointer-events-none absolute inset-2 rounded-full border border-white/60" />
          <div className="pointer-events-none absolute inset-4 rounded-full border border-[#84786E]/10" />

          {/* Ảnh bìa tròn ở tâm đĩa CD */}
          <div
            className={`relative ${coverSize} rounded-full overflow-hidden border-2 border-white/90 shadow-inner bg-[#F2E4D9]`}
          >
            <img
              src={track.coverUrl || DEFAULT_DISC_COVER}
              alt={track.title || 'Bìa đĩa CD'}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Lỗ trục giữa đĩa CD */}
          <div
            className={`absolute ${holeSize} rounded-full bg-white border border-[#CFC7BE] shadow-inner`}
          />
        </div>

        {/* Cần gạt đĩa (Tonearm) góc trên phải */}
        <div
          className={`pointer-events-none absolute top-3 right-3 origin-[10px_10px] transition-transform duration-500 ${
            isPlaying ? 'rotate-[20deg]' : 'rotate-0'
          }`}
        >
          {/* Trục xoay */}
          <div className="w-5 h-5 rounded-full bg-[#E5E0DA] border border-[#CCC4BC] shadow-xs flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-[#B5ABA2]" />
          </div>
          {/* Thanh cần */}
          <div
            className={`mx-auto w-[3px] ${
              size === 'sm' ? 'h-14' : 'h-24 sm:h-28'
            } bg-gradient-to-b from-[#CFC8C1] to-[#E6E1DC] rounded-full`}
          />
          {/* Đầu kim đọc đĩa */}
          <div className="-mt-1 mx-auto w-2.5 h-4 rounded-sm bg-[#BEB6AE] border border-[#A59C93] shadow-2xs" />
        </div>

        {/* Đèn trạng thái & chữ ký nhỏ dưới máy */}
        <span
          className={`absolute bottom-3 left-3.5 w-2 h-2 rounded-full transition-colors ${
            isPlaying ? 'bg-[#65B2D6] shadow-[0_0_8px_#65B2D6]' : 'bg-[#CFC7BE]'
          }`}
        />
        {size === 'md' && (
          <span className="pointer-events-none absolute bottom-2.5 right-4 text-[10px] text-[#9E9389] tracking-tight">
            âm thanh nhỏ xinh
          </span>
        )}
      </button>

      {/* Trình nhúng SoundCloud Widget ẩn (chạy âm thanh thật qua API) */}
      {validUrl && (
        <iframe
          ref={iframeRef}
          title="SoundCloud Player"
          src={embedSrc}
          allow="autoplay"
          className="sr-only w-px h-px border-0 opacity-0 pointer-events-none"
        />
      )}
    </div>
  );
};

interface SoundCloudCdModalProps {
  initialTrack: SoundCloudTrack | null;
  confirmLabel?: string;
  onClose: () => void;
  onSkip: () => void;
  onConfirm: (track: SoundCloudTrack) => void;
}

export const SoundCloudCdModal: React.FC<SoundCloudCdModalProps> = ({
  initialTrack,
  confirmLabel = 'Xác nhận & Hoàn tất',
  onClose,
  onSkip,
  onConfirm,
}) => {
  const [url, setUrl] = useState(initialTrack?.url ?? DEFAULT_SOUNDCLOUD_URL);
  const [title, setTitle] = useState(
    initialTrack?.title ?? 'Gió mùa hè — những ngày êm đềm'
  );
  const [coverUrl, setCoverUrl] = useState<string | null>(
    initialTrack?.coverUrl ?? null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusText, setStatusText] = useState('Sẵn sàng phát từ SoundCloud');
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const currentTrack: SoundCloudTrack = {
    url: url.trim(),
    title: title.trim() || 'Giai điệu kỷ niệm',
    coverUrl,
  };

  const handleConfirm = () => {
    setIsPlaying(false);
    onConfirm(currentTrack);
  };

  return (
    <div
      onClick={() => {
        setIsPlaying(false);
        onClose();
      }}
      className="fixed inset-0 z-50 bg-[#433A33]/35 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(67,58,51,0.22)] border border-[#E8DDD3] grid grid-cols-1 md:grid-cols-[290px_1fr] bg-white my-auto"
      >
        {/* Cột trái: Nền kem ấm + Máy phát đĩa CD */}
        <div className="bg-[#F2E4D9] px-6 py-7 flex flex-col items-center justify-center text-center">
          <p className="font-handwriting text-2xl font-medium text-[#433A33] mb-4">
            giai điệu cho câu chuyện của bạn
          </p>

          <CdDiscPlayer
            track={currentTrack}
            size="md"
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onWidgetPlayStateChange={setIsPlaying}
            onStatusChange={setStatusText}
          />

          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            onChange={handleCoverUpload}
            className="hidden"
          />

          <div className="mt-4 w-full max-w-[216px] space-y-2">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#FAF6F2] text-[#433A33] text-xs font-medium py-2.5 px-3 rounded-xl border border-[#E5D7CA] shadow-2xs transition-colors cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#65B2D6]" />
              Đổi ảnh bìa đĩa
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#FAF6F2] text-[#433A33] text-xs font-medium py-2.5 px-3 rounded-xl border border-[#E5D7CA] shadow-2xs transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#65B2D6]" />
                  Tạm dừng
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#65B2D6] fill-[#65B2D6]" />
                  Phát thử
                </>
              )}
            </button>
          </div>
        </div>

        {/* Cột phải: Nhập link SoundCloud & tên bài hát */}
        <div className="bg-white px-6 sm:px-8 py-6 sm:py-7 flex flex-col justify-between relative">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onClose();
            }}
            aria-label="Đóng hộp thoại gắn nhạc"
            className="absolute top-4 right-4 p-1.5 rounded-full text-[#84786E] hover:bg-[#F2E4D9]/60 hover:text-[#433A33] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#84786E]">
              <Music className="w-3.5 h-3.5 text-[#C67B5C]" />
              <span>Thêm âm nhạc · SoundCloud</span>
            </div>

            <h2 className="mt-2 font-[Lora] text-2xl sm:text-[26px] font-medium text-[#433A33] leading-snug">
              Mỗi kỷ niệm đều có một giai điệu.
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#84786E]">
              Dán một bài hát hoặc playlist SoundCloud để lưu giữ âm thanh cho trang này.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sc-url-input"
                    className="text-xs font-medium text-[#433A33]"
                  >
                    Đường dẫn SoundCloud
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUrl(DEFAULT_SOUNDCLOUD_URL);
                      setTitle('Gió mùa hè — những ngày êm đềm');
                    }}
                    className="text-[11px] text-[#65B2D6] hover:underline cursor-pointer"
                  >
                    Dùng link nhạc mẫu
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-[#FAF8F6] border border-[#E2D8CE] focus-within:border-[#65B2D6] rounded-xl px-3 py-2.5">
                  <Disc3 className="w-4 h-4 text-[#C67B5C] shrink-0" />
                  <input
                    id="sc-url-input"
                    type="url"
                    value={url}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setUrl(e.target.value);
                    }}
                    placeholder="https://soundcloud.com/ten-nghe-si/ten-bai-hat"
                    className="w-full bg-transparent text-xs sm:text-sm text-[#433A33] placeholder:text-[#B5A99D] outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sc-title-input"
                  className="block text-xs font-medium text-[#433A33] mb-1.5"
                >
                  Tên bài hát (chữ viết tay Mali)
                </label>
                <input
                  id="sc-title-input"
                  type="text"
                  maxLength={60}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Gió mùa hè — những ngày êm đềm"
                  className="w-full bg-white border border-[#E2D8CE] focus:border-[#65B2D6] rounded-xl px-3.5 py-2 font-handwriting text-xl text-[#433A33] placeholder:text-[#B5A99D] outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#84786E] bg-[#DCECEE]/45 px-3 py-2 rounded-xl">
                <span>Trạng thái phát thử:</span>
                <span className="font-medium text-[#2F6A85]">{statusText}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#EFE7DF] flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onSkip();
              }}
              className="px-4 py-2.5 rounded-xl bg-[#F5EFE9] hover:bg-[#ECE2D8] text-xs sm:text-sm font-medium text-[#6E6259] transition-colors cursor-pointer"
            >
              Bỏ qua nhạc
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#65B2D6] hover:bg-[#53A2C7] text-white text-xs sm:text-sm font-medium shadow-xs transition-colors cursor-pointer"
            >
              <span>{confirmLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
