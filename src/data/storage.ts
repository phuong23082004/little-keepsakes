import { createInitialPages } from './catalog';
import type {
  FriendEntry,
  KeepsakeBook,
  OwnerAccount,
  ScrapbookPage,
} from '../types/editor';

export interface OwnerBookSummary extends KeepsakeBook {
  entryCount: number;
  coverPage: ScrapbookPage | null;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

const STORAGE_KEYS = {
  TOKEN: 'lk_api_token_v1',
  OWNERS: 'lk_owners_v1',
  SESSION: 'lk_session_owner_id_v1',
  BOOKS: 'lk_books_v1',
  ENTRIES: 'lk_entries_v1',
  SEED_VERSION: 'lk_seed_version_v1',
  FRIEND_CLIENT_TOKEN: 'lk_friend_client_token_v1',
  FRIEND_SUBMISSIONS: 'lk_friend_submissions_v1',
};

export function getFriendClientToken(): string {
  let token = localStorage.getItem(STORAGE_KEYS.FRIEND_CLIENT_TOKEN);
  if (!token) {
    token = `fc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_KEYS.FRIEND_CLIENT_TOKEN, token);
  }
  return token;
}

let activeBackend: 'sqlite-api' | 'local-fallback' = 'sqlite-api';

export function getActiveStorageBackend(): 'sqlite-api' | 'local-fallback' {
  return activeBackend;
}

const SEED_OWNERS: OwnerAccount[] = [];
const SEED_BOOKS: KeepsakeBook[] = [];

const SAMPLE_MOUNTAIN_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#DCECEE"/><stop offset="100%" stop-color="#F2E4D9"/></linearGradient></defs><rect width="400" height="300" fill="url(#s)"/><path d="M0 215 L100 120 L210 195 L305 110 L400 190 L400 300 L0 300 Z" fill="#89B4C4" opacity="0.7"/><path d="M0 245 L140 175 L255 230 L400 185 L400 300 L0 300 Z" fill="#65B2D6" opacity="0.45"/><circle cx="310" cy="64" r="22" fill="#FFF7DF"/></svg>`
)}`;

const SAMPLE_SCHOOL_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F2E4D9"/><stop offset="100%" stop-color="#DCECEE"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><rect x="75" y="120" width="250" height="120" rx="8" fill="#FFFDF9" stroke="#D5C7B8" stroke-width="3"/><polygon points="55,125 200,60 345,125" fill="#E0A59B"/><rect x="175" y="175" width="50" height="65" rx="4" fill="#65B2D6" opacity="0.75"/><circle cx="200" cy="100" r="14" fill="#FFF6DC"/></svg>`
)}`;

function createStarterBundleForOwner(
  ownerId: string,
  ownerName: string
): { books: KeepsakeBook[]; entries: FriendEntry[] } {
  const tag = Math.random().toString(36).slice(2, 8);
  const bookSummerId = `book-summer-${tag}`;
  const bookLettersId = `book-letters-${tag}`;
  const bookYouthId = `book-youth-${tag}`;
  const samplePages = createInitialPages();

  const books: KeepsakeBook[] = [
    {
      id: bookSummerId,
      slug: `mua-he-con-mai-${tag}`,
      ownerId,
      ownerName,
      title: 'Mùa hè còn mãi.',
      subtitle: 'Những khoảnh khắc nắng vàng cùng hội bạn thân',
      backdropColor: '#DCECEE',
      createdAt: '2026-06-15T10:00:00.000Z',
    },
    {
      id: bookLettersId,
      slug: `nhung-la-thu-gui-ha-${tag}`,
      ownerId,
      ownerName,
      title: 'Những lá thư gửi Hạ',
      subtitle: 'Cuốn sổ lưu bút sinh nhật đầy ắp yêu thương',
      backdropColor: '#EFE6DE',
      createdAt: '2026-08-02T09:00:00.000Z',
    },
    {
      id: bookYouthId,
      slug: `ky-yeu-thanh-xuan-12a1-${tag}`,
      ownerId,
      ownerName,
      title: 'Kỷ yếu thanh xuân 12A1',
      subtitle: 'Những ngày cuối cấp đầy tiếng cười dưới sân trường',
      backdropColor: '#F2E2E4',
      createdAt: '2026-05-20T08:00:00.000Z',
    },
  ];

  const rawEntries = createSeedEntriesRaw(samplePages);
  const bookIdMap: Record<string, string> = {
    'book-summer': bookSummerId,
    'book-letters': bookLettersId,
    'book-youth': bookYouthId,
  };
  const entries: FriendEntry[] = rawEntries.map((item, idx) => ({
    ...item,
    id: `entry-${tag}-${idx + 1}`,
    bookId: bookIdMap[item.bookId] || item.bookId,
  }));

  return { books, entries };
}

function createSeedEntriesRaw(samplePages: ScrapbookPage[]): FriendEntry[] {
  return [
    {
      id: 'entry-seed-1',
      bookId: 'book-summer',
      senderName: 'Thảo Vy',
      message: 'Cảm ơn cậu vì một mùa hè rực rỡ nhất!',
      page: samplePages[0],
      music: {
        url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
        title: 'Gió mùa hè — những ngày êm đềm',
        coverUrl: null,
      },
      createdAt: '2026-06-16T14:20:00.000Z',
    },
    {
      id: 'entry-seed-2',
      bookId: 'book-summer',
      senderName: 'Hoàng Nam',
      message: 'Chúc tụi mình mãi giữ được sự vô tư như bây giờ nhé.',
      page: {
        id: 'page-seed-2',
        paperStyle: 'grid',
        items: [
          {
            id: 's2-title',
            type: 'text',
            x: 50,
            y: 22,
            widthPct: 76,
            rotation: -1,
            zIndex: 1,
            text: 'Chúc tụi mình mãi vô tư như bây giờ nhé!',
            font: 'dancing',
            fontSize: 28,
            color: '#2F6A85',
            align: 'center',
          },
          {
            id: 's2-flower',
            type: 'asset',
            x: 50,
            y: 54,
            widthPct: 36,
            rotation: 0,
            zIndex: 2,
            src: '/assets/flowers/flower (1).png',
            label: 'Bó cẩm tú cầu xanh',
          },
          {
            id: 's2-sign',
            type: 'text',
            x: 52,
            y: 80,
            widthPct: 60,
            rotation: 0,
            zIndex: 3,
            text: '— Thân thương, Hoàng Nam',
            font: 'caveat',
            fontSize: 20,
            color: '#433A33',
            align: 'center',
          },
        ],
      },
      music: {
        url: 'https://soundcloud.com/monstercat/sets/monstercat-lofi',
        title: 'Chiều nắng nhẹ trên đồi thông',
        coverUrl: null,
      },
      createdAt: '2026-06-17T08:15:00.000Z',
    },
    {
      id: 'entry-seed-4',
      bookId: 'book-summer',
      senderName: 'Bảo Ngọc',
      message: 'Giữ lại từng khoảnh khắc nhỏ bé nhưng thật dịu dàng bên nhau.',
      page: {
        id: 'page-seed-4',
        paperStyle: 'dots',
        items: [
          {
            id: 's4-title',
            type: 'text',
            x: 50,
            y: 13,
            widthPct: 78,
            rotation: 0,
            zIndex: 1,
            text: 'Chuyến đi Đà Lạt ngày nắng nhẹ',
            font: 'dancing',
            fontSize: 28,
            color: '#433A33',
            align: 'center',
          },
          {
            id: 's4-photo',
            type: 'photo',
            x: 48,
            y: 44,
            widthPct: 54,
            rotation: -3,
            zIndex: 2,
            src: SAMPLE_MOUNTAIN_SVG,
            caption: 'sương sớm trên đồi thông',
            frameStyle: 'polaroid',
            tapeColor: '#B8D8E6',
          },
          {
            id: 's4-flower',
            type: 'asset',
            x: 22,
            y: 77,
            widthPct: 24,
            rotation: -6,
            zIndex: 3,
            src: '/assets/flowers/flower (4).png',
            label: 'Bó tulip trắng xanh',
          },
          {
            id: 's4-sticker',
            type: 'asset',
            x: 78,
            y: 77,
            widthPct: 22,
            rotation: 5,
            zIndex: 4,
            src: '/assets/stickers/sticker (9).png',
            label: 'Mèo ôm hoa hồng',
          },
          {
            id: 's4-quote',
            type: 'text',
            x: 50,
            y: 80,
            widthPct: 44,
            rotation: 0,
            zIndex: 5,
            text: 'Mãi nhớ buổi chiều cùng nhau uống trà ấm ♡',
            font: 'caveat',
            fontSize: 17,
            color: '#6A8E7F',
            align: 'center',
          },
        ],
      },
      music: {
        url: 'https://soundcloud.com/lofi-girl-328882353/morning-coffee',
        title: 'Sương sớm Đà Lạt — tách trà ấm',
        coverUrl: null,
      },
      createdAt: '2026-06-18T16:40:00.000Z',
    },
    {
      id: 'entry-seed-5',
      bookId: 'book-summer',
      senderName: 'Minh Khôi',
      message: 'Hẹn mùa hè năm sau lại đi cùng nhau một chuyến nữa nha!',
      page: {
        id: 'page-seed-5',
        paperStyle: 'lined',
        items: [
          {
            id: 's5-title',
            type: 'text',
            x: 50,
            y: 18,
            widthPct: 76,
            rotation: 0,
            zIndex: 1,
            text: 'Ghi chú nhanh trước ngày chia tay',
            font: 'patrick',
            fontSize: 25,
            color: '#2F6A85',
            align: 'center',
          },
          {
            id: 's5-body',
            type: 'text',
            x: 50,
            y: 38,
            widthPct: 74,
            rotation: 0,
            zIndex: 2,
            text: 'Đừng quên lời hứa năm sau tụi mình lại hẹn nhau ở biển nhé.\nChúc mọi người luôn rạng rỡ và vui vẻ!',
            font: 'caveat',
            fontSize: 19,
            color: '#433A33',
            align: 'center',
          },
          {
            id: 's5-st1',
            type: 'asset',
            x: 32,
            y: 68,
            widthPct: 26,
            rotation: -5,
            zIndex: 3,
            src: '/assets/stickers/sticker (3).png',
            label: 'Thỏ lấp lánh',
          },
          {
            id: 's5-st2',
            type: 'asset',
            x: 68,
            y: 68,
            widthPct: 24,
            rotation: 6,
            zIndex: 4,
            src: '/assets/stickers/sticker (8).png',
            label: 'Mèo mắt to',
          },
          {
            id: 's5-sign',
            type: 'text',
            x: 50,
            y: 88,
            widthPct: 50,
            rotation: 0,
            zIndex: 5,
            text: '— Minh Khôi ✦',
            font: 'caveat',
            fontSize: 20,
            color: '#84786E',
            align: 'center',
          },
        ],
      },
      music: null,
      createdAt: '2026-06-19T09:10:00.000Z',
    },
    {
      id: 'entry-seed-3',
      bookId: 'book-letters',
      senderName: 'Khánh Linh',
      message: 'Chúc mừng sinh nhật tuổi mới thật nhiều niềm vui!',
      page: {
        id: 'page-seed-3',
        paperStyle: 'blush',
        items: [
          {
            id: 's3-title',
            type: 'text',
            x: 50,
            y: 24,
            widthPct: 76,
            rotation: 0,
            zIndex: 1,
            text: 'Chúc mừng sinh nhật tuổi mới thật nhiều niềm vui!',
            font: 'caveat',
            fontSize: 28,
            color: '#433A33',
            align: 'center',
          },
          {
            id: 's3-sticker',
            type: 'asset',
            x: 50,
            y: 56,
            widthPct: 32,
            rotation: 2,
            zIndex: 2,
            src: '/assets/stickers/sticker (5).png',
            label: 'Mèo con tặng bánh',
          },
          {
            id: 's3-sign',
            type: 'text',
            x: 50,
            y: 82,
            widthPct: 55,
            rotation: 0,
            zIndex: 3,
            text: '— Khánh Linh ♡',
            font: 'caveat',
            fontSize: 20,
            color: '#9C6F71',
            align: 'center',
          },
        ],
      },
      music: null,
      createdAt: '2026-08-03T11:30:00.000Z',
    },
    {
      id: 'entry-seed-6',
      bookId: 'book-letters',
      senderName: 'Gia Huy',
      message: 'Tuổi mới thật nhiều bình an và nụ cười rạng rỡ nhé!',
      page: {
        id: 'page-seed-6',
        paperStyle: 'cream',
        items: [
          {
            id: 's6-title',
            type: 'text',
            x: 50,
            y: 16,
            widthPct: 76,
            rotation: 0,
            zIndex: 1,
            text: 'Chúc Hạ tuổi mới thật nhiều niềm vui',
            font: 'dancing',
            fontSize: 29,
            color: '#9C6F71',
            align: 'center',
          },
          {
            id: 's6-flower',
            type: 'asset',
            x: 33,
            y: 52,
            widthPct: 32,
            rotation: -4,
            zIndex: 2,
            src: '/assets/flowers/flower (7).png',
            label: 'Bó hồng trắng nơ xanh',
          },
          {
            id: 's6-sticker',
            type: 'asset',
            x: 68,
            y: 52,
            widthPct: 28,
            rotation: 4,
            zIndex: 3,
            src: '/assets/stickers/sticker (7).png',
            label: 'Cún ôm bó hoa',
          },
          {
            id: 's6-note',
            type: 'text',
            x: 50,
            y: 80,
            widthPct: 74,
            rotation: 0,
            zIndex: 4,
            text: 'Luôn vững tin trên con đường cậu chọn nhé! — Gia Huy',
            font: 'caveat',
            fontSize: 19,
            color: '#433A33',
            align: 'center',
          },
        ],
      },
      music: {
        url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
        title: 'Khúc hát dịu dàng ngày sinh nhật',
        coverUrl: null,
      },
      createdAt: '2026-08-04T15:00:00.000Z',
    },
    {
      id: 'entry-seed-7',
      bookId: 'book-letters',
      senderName: 'Thanh Trúc',
      message: 'Gửi bó hoa tím nhỏ thay lời chúc chân thành nhất!',
      page: {
        id: 'page-seed-7',
        paperStyle: 'dots',
        items: [
          {
            id: 's7-flower',
            type: 'asset',
            x: 50,
            y: 42,
            widthPct: 40,
            rotation: 0,
            zIndex: 1,
            src: '/assets/flowers/flower (9).png',
            label: 'Bó hoa tím dịu dàng',
          },
          {
            id: 's7-msg',
            type: 'text',
            x: 50,
            y: 74,
            widthPct: 76,
            rotation: 0,
            zIndex: 2,
            text: 'Cảm ơn cậu vì luôn lắng nghe và ở bên tớ suốt năm qua ♡',
            font: 'caveat',
            fontSize: 21,
            color: '#433A33',
            align: 'center',
          },
          {
            id: 's7-sign',
            type: 'text',
            x: 50,
            y: 86,
            widthPct: 50,
            rotation: 0,
            zIndex: 3,
            text: '— Thanh Trúc',
            font: 'dancing',
            fontSize: 24,
            color: '#9C6F71',
            align: 'center',
          },
        ],
      },
      music: {
        url: 'https://soundcloud.com/monstercat/sets/monstercat-lofi',
        title: 'Ánh nắng ban mai nhẹ nhàng',
        coverUrl: null,
      },
      createdAt: '2026-08-05T10:15:00.000Z',
    },
    {
      id: 'entry-seed-8',
      bookId: 'book-youth',
      senderName: 'Hải Đăng',
      message: 'Mãi nhớ những buổi trực nhật và tiếng trống trường tan học!',
      page: {
        id: 'page-seed-8',
        paperStyle: 'grid',
        items: [
          {
            id: 's8-title',
            type: 'text',
            x: 50,
            y: 14,
            widthPct: 80,
            rotation: 0,
            zIndex: 1,
            text: 'Góc sân trường năm cuối cấp',
            font: 'dancing',
            fontSize: 30,
            color: '#2F6A85',
            align: 'center',
          },
          {
            id: 's8-photo',
            type: 'photo',
            x: 50,
            y: 47,
            widthPct: 56,
            rotation: 2,
            zIndex: 2,
            src: SAMPLE_SCHOOL_SVG,
            caption: '12A1 — thanh xuân không quên',
            frameStyle: 'washi',
            tapeColor: '#E8C5BA',
          },
          {
            id: 's8-m1',
            type: 'asset',
            x: 26,
            y: 82,
            widthPct: 18,
            rotation: -4,
            zIndex: 3,
            src: '/assets/mascots/chiikawa.png',
            label: 'Chiikawa',
          },
          {
            id: 's8-m2',
            type: 'asset',
            x: 74,
            y: 82,
            widthPct: 18,
            rotation: 4,
            zIndex: 4,
            src: '/assets/mascots/hachiware.png',
            label: 'Hachiware',
          },
          {
            id: 's8-sign',
            type: 'text',
            x: 50,
            y: 84,
            widthPct: 40,
            rotation: 0,
            zIndex: 5,
            text: '— Hải Đăng',
            font: 'caveat',
            fontSize: 20,
            color: '#433A33',
            align: 'center',
          },
        ],
      },
      music: {
        url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
        title: 'Tháng năm rực rỡ dưới tán phượng',
        coverUrl: null,
      },
      createdAt: '2026-05-21T11:00:00.000Z',
    },
    {
      id: 'entry-seed-9',
      bookId: 'book-youth',
      senderName: 'Thu Hà',
      message: 'Chúc cả lớp mình đều đỗ nguyện vọng mơ ước nhé!',
      page: {
        id: 'page-seed-9',
        paperStyle: 'lined',
        items: [
          {
            id: 's9-flower',
            type: 'asset',
            x: 34,
            y: 44,
            widthPct: 34,
            rotation: -5,
            zIndex: 1,
            src: '/assets/flowers/flower (2).png',
            label: 'Bó hoa pastel',
          },
          {
            id: 's9-sticker',
            type: 'asset',
            x: 69,
            y: 44,
            widthPct: 26,
            rotation: 5,
            zIndex: 2,
            src: '/assets/stickers/sticker (2).png',
            label: 'Cún ngầu',
          },
          {
            id: 's9-note',
            type: 'text',
            x: 50,
            y: 78,
            widthPct: 76,
            rotation: 0,
            zIndex: 3,
            text: 'Dù mai này mỗi đứa một nơi vẫn phải giữ liên lạc đấy nhé!\n— Thu Hà 12A1',
            font: 'caveat',
            fontSize: 19,
            color: '#433A33',
            align: 'center',
          },
        ],
      },
      music: null,
      createdAt: '2026-05-22T14:30:00.000Z',
    },
  ];
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureLocalSeedData(): void {
  if (!localStorage.getItem(STORAGE_KEYS.OWNERS)) {
    writeJson(STORAGE_KEYS.OWNERS, SEED_OWNERS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.BOOKS)) {
    writeJson(STORAGE_KEYS.BOOKS, SEED_BOOKS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.ENTRIES)) {
    writeJson(STORAGE_KEYS.ENTRIES, []);
  }

  if (localStorage.getItem(STORAGE_KEYS.SEED_VERSION) !== 'v3-no-demo-owner') {
    const existingOwners = readJson<OwnerAccount[]>(STORAGE_KEYS.OWNERS, []);
    const filteredOwners = existingOwners.filter(
      (o) => o.id !== 'owner-demo' && o.email.toLowerCase() !== 'minhanh@example.com'
    );
    writeJson(STORAGE_KEYS.OWNERS, filteredOwners);

    if (localStorage.getItem(STORAGE_KEYS.SESSION) === 'owner-demo') {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }

    const existingBooks = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, []);
    const removedBookIds = new Set(
      existingBooks.filter((b) => b.ownerId === 'owner-demo').map((b) => b.id)
    );
    writeJson(
      STORAGE_KEYS.BOOKS,
      existingBooks.filter((b) => b.ownerId !== 'owner-demo')
    );

    const existingEntries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []);
    writeJson(
      STORAGE_KEYS.ENTRIES,
      existingEntries.filter((e) => !removedBookIds.has(e.bookId))
    );

    localStorage.setItem(STORAGE_KEYS.SEED_VERSION, 'v3-no-demo-owner');
  }
}

function getToken(): string {
  return localStorage.getItem(STORAGE_KEYS.TOKEN) || '';
}

function setToken(token: string): void {
  if (token) localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  else localStorage.removeItem(STORAGE_KEYS.TOKEN);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ reached: true; status: number; data: T } | { reached: false }> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      activeBackend = 'local-fallback';
      return { reached: false };
    }
    const data = (await res.json()) as T;
    activeBackend = 'sqlite-api';
    return { reached: true, status: res.status, data };
  } catch {
    activeBackend = 'local-fallback';
    return { reached: false };
  }
}

function toSlug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base || 'so-luu-but'}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function getCurrentOwner(): Promise<OwnerAccount | null> {
  const res = await apiRequest<{ owner?: OwnerAccount }>('/auth/me');
  if (res.reached) {
    return res.status === 200 && res.data.owner ? res.data.owner : null;
  }

  ensureLocalSeedData();
  const ownerId = localStorage.getItem(STORAGE_KEYS.SESSION);
  if (!ownerId) return null;
  const owners = readJson<OwnerAccount[]>(STORAGE_KEYS.OWNERS, SEED_OWNERS);
  return owners.find((o) => o.id === ownerId) ?? null;
}

export async function signInOwner(
  email: string,
  password: string
): Promise<{ ok: true; owner: OwnerAccount } | { ok: false; error: string }> {
  const res = await apiRequest<{
    token?: string;
    owner?: OwnerAccount;
    error?: string;
  }>('/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  if (res.reached) {
    if (res.status === 200 && res.data.owner && res.data.token) {
      setToken(res.data.token);
      return { ok: true, owner: res.data.owner };
    }
    return { ok: false, error: res.data.error || 'Đăng nhập thất bại.' };
  }

  ensureLocalSeedData();
  const owners = readJson<OwnerAccount[]>(STORAGE_KEYS.OWNERS, SEED_OWNERS);
  const found = owners.find(
    (o) => o.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!found || found.password !== password) {
    return { ok: false, error: 'Email hoặc mật khẩu chưa chính xác.' };
  }
  localStorage.setItem(STORAGE_KEYS.SESSION, found.id);
  return { ok: true, owner: found };
}

export async function signUpOwner(
  name: string,
  email: string,
  password: string
): Promise<{ ok: true; owner: OwnerAccount } | { ok: false; error: string }> {
  const res = await apiRequest<{
    token?: string;
    owner?: OwnerAccount;
    error?: string;
  }>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });

  if (res.reached) {
    if (res.status === 201 && res.data.owner && res.data.token) {
      setToken(res.data.token);
      return { ok: true, owner: res.data.owner };
    }
    return { ok: false, error: res.data.error || 'Đăng ký thất bại.' };
  }

  ensureLocalSeedData();
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanName || !cleanEmail || password.length < 4) {
    return {
      ok: false,
      error: 'Vui lòng nhập đầy đủ tên, email và mật khẩu (tối thiểu 4 ký tự).',
    };
  }
  const owners = readJson<OwnerAccount[]>(STORAGE_KEYS.OWNERS, SEED_OWNERS);
  if (owners.some((o) => o.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: 'Email này đã được đăng ký trước đó.' };
  }
  const newOwner: OwnerAccount = {
    id: `owner-${Date.now().toString(36)}`,
    name: cleanName,
    email: cleanEmail,
    password,
  };
  writeJson(STORAGE_KEYS.OWNERS, [...owners, newOwner]);
  const starter = createStarterBundleForOwner(newOwner.id, newOwner.name);
  const existingBooks = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, []);
  const existingEntries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []);
  writeJson(STORAGE_KEYS.BOOKS, [...starter.books, ...existingBooks]);
  writeJson(STORAGE_KEYS.ENTRIES, [...existingEntries, ...starter.entries]);
  localStorage.setItem(STORAGE_KEYS.SESSION, newOwner.id);
  return { ok: true, owner: newOwner };
}

export async function signOutOwner(): Promise<void> {
  await apiRequest('/auth/signout', { method: 'POST' });
  setToken('');
  localStorage.removeItem(STORAGE_KEYS.SESSION);
}

export async function getBooksByOwner(ownerId: string): Promise<OwnerBookSummary[]> {
  const res = await apiRequest<{ books?: OwnerBookSummary[] }>('/books');
  if (res.reached && res.status === 200 && res.data.books) {
    return res.data.books;
  }

  ensureLocalSeedData();
  const books = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, SEED_BOOKS).filter(
    (b) => b.ownerId === ownerId
  );
  const entries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []);
  return books.map((b) => {
    const bookEntries = entries.filter((e) => e.bookId === b.id);
    return {
      ...b,
      entryCount: bookEntries.length,
      coverPage: bookEntries[0]?.page ?? null,
    };
  });
}

export async function createBookForOwner(
  owner: OwnerAccount,
  payload: { title: string; subtitle: string; backdropColor: string }
): Promise<OwnerBookSummary> {
  const res = await apiRequest<{ book?: OwnerBookSummary }>('/books', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.reached && res.status === 201 && res.data.book) {
    return res.data.book;
  }

  ensureLocalSeedData();
  const books = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, SEED_BOOKS);
  const newBook: KeepsakeBook = {
    id: `book-${Date.now().toString(36)}`,
    slug: toSlug(payload.title),
    ownerId: owner.id,
    ownerName: owner.name,
    title: payload.title.trim() || 'Cuốn sổ lưu bút mới',
    subtitle: payload.subtitle.trim() || 'Lưu giữ những trang kỷ niệm đáng nhớ',
    backdropColor: payload.backdropColor,
    createdAt: new Date().toISOString(),
  };
  writeJson(STORAGE_KEYS.BOOKS, [newBook, ...books]);
  return { ...newBook, entryCount: 0, coverPage: null };
}

/**
 * Công khai cho Luồng 2 (Bạn bè): chỉ lấy metadata của cuốn sổ, tuyệt đối không lộ entries
 */
export async function getBookBySlug(slug: string): Promise<KeepsakeBook | null> {
  const res = await apiRequest<{ book?: KeepsakeBook }>(
    `/public/books/${encodeURIComponent(slug)}`
  );
  if (res.reached) {
    return res.status === 200 && res.data.book ? res.data.book : null;
  }

  ensureLocalSeedData();
  const books = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, SEED_BOOKS);
  return books.find((b) => b.slug === slug) ?? null;
}

export async function getMySubmittedEntryForBook(
  slug: string,
  bookId: string
): Promise<FriendEntry | null> {
  const clientToken = getFriendClientToken();
  const res = await apiRequest<{ entry?: FriendEntry | null }>(
    `/public/books/${encodeURIComponent(slug)}/my-entry?clientToken=${encodeURIComponent(clientToken)}`
  );
  if (res.reached && res.status === 200) {
    return res.data.entry ?? null;
  }

  ensureLocalSeedData();
  const map = readJson<Record<string, FriendEntry>>(STORAGE_KEYS.FRIEND_SUBMISSIONS, {});
  return map[bookId] ?? null;
}

export async function submitFriendEntry(
  slug: string,
  entry: Omit<FriendEntry, 'id' | 'createdAt'>,
  options: { replaceExisting?: boolean } = {}
): Promise<
  | { ok: true; entry: FriendEntry; replaced: boolean }
  | { ok: false; conflict: true; error: string; existingEntry: FriendEntry }
> {
  const clientToken = getFriendClientToken();
  const res = await apiRequest<{
    entry?: FriendEntry;
    existingEntry?: FriendEntry;
    error?: string;
  }>(`/public/books/${encodeURIComponent(slug)}/entries`, {
    method: 'POST',
    body: JSON.stringify({
      ...entry,
      clientToken,
      replaceExisting: Boolean(options.replaceExisting),
    }),
  });

  if (res.reached) {
    if ((res.status === 201 || res.status === 200) && res.data.entry) {
      const map = readJson<Record<string, FriendEntry>>(STORAGE_KEYS.FRIEND_SUBMISSIONS, {});
      map[entry.bookId] = res.data.entry;
      writeJson(STORAGE_KEYS.FRIEND_SUBMISSIONS, map);
      return { ok: true, entry: res.data.entry, replaced: res.status === 200 };
    }
    if (res.status === 409 && res.data.existingEntry) {
      return {
        ok: false,
        conflict: true,
        error:
          res.data.error ||
          'Mỗi người bạn chỉ được gửi 1 trang lưu bút cho cuốn sổ này.',
        existingEntry: res.data.existingEntry,
      };
    }
    throw new Error(res.data.error || 'Không thể gửi lưu bút.');
  }

  // Fallback tĩnh khi không chạy SQLite API
  ensureLocalSeedData();
  const map = readJson<Record<string, FriendEntry>>(STORAGE_KEYS.FRIEND_SUBMISSIONS, {});
  const existing = map[entry.bookId];
  const entries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []);

  if (existing && !options.replaceExisting) {
    return {
      ok: false,
      conflict: true,
      error: 'Mỗi người bạn chỉ được gửi 1 trang lưu bút cho cuốn sổ này.',
      existingEntry: existing,
    };
  }

  if (existing && options.replaceExisting) {
    const updated: FriendEntry = {
      ...existing,
      ...entry,
      createdAt: new Date().toISOString(),
    };
    const nextEntries = entries.map((e) => (e.id === existing.id ? updated : e));
    writeJson(STORAGE_KEYS.ENTRIES, nextEntries);
    map[entry.bookId] = updated;
    writeJson(STORAGE_KEYS.FRIEND_SUBMISSIONS, map);
    return { ok: true, entry: updated, replaced: true };
  }

  const saved: FriendEntry = {
    ...entry,
    id: `entry-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    createdAt: new Date().toISOString(),
  };
  writeJson(STORAGE_KEYS.ENTRIES, [...entries, saved]);
  map[entry.bookId] = saved;
  writeJson(STORAGE_KEYS.FRIEND_SUBMISSIONS, map);
  return { ok: true, entry: saved, replaced: false };
}

/**
 * Chỉ dùng cho Chủ sổ đã đăng nhập (Luồng 3 & 4)
 */
export async function getBookWithEntriesForOwner(
  bookId: string
): Promise<
  | { ok: true; book: KeepsakeBook; entries: FriendEntry[] }
  | {
      ok: false;
      reason: 'unauthenticated' | 'forbidden' | 'not_found';
      error: string;
    }
> {
  const res = await apiRequest<{
    book?: KeepsakeBook;
    entries?: FriendEntry[];
    error?: string;
  }>(`/books/${encodeURIComponent(bookId)}`);

  if (res.reached) {
    if (res.status === 200 && res.data.book && res.data.entries) {
      return { ok: true, book: res.data.book, entries: res.data.entries };
    }
    if (res.status === 401) {
      return {
        ok: false,
        reason: 'unauthenticated',
        error: res.data.error || 'Bạn cần đăng nhập tài khoản chủ sổ.',
      };
    }
    if (res.status === 403) {
      return {
        ok: false,
        reason: 'forbidden',
        error: res.data.error || 'Bạn không có quyền đọc cuốn sổ này.',
      };
    }
    return {
      ok: false,
      reason: 'not_found',
      error: res.data.error || 'Không tìm thấy cuốn sổ.',
    };
  }

  // Fallback tĩnh khi không chạy Node API
  const currentOwner = await getCurrentOwner();
  if (!currentOwner) {
    return {
      ok: false,
      reason: 'unauthenticated',
      error: 'Bạn cần đăng nhập tài khoản chủ sổ để đọc cuốn sổ này.',
    };
  }
  const books = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, SEED_BOOKS);
  const book = books.find((b) => b.id === bookId);
  if (!book) {
    return { ok: false, reason: 'not_found', error: 'Không tìm thấy cuốn sổ.' };
  }
  if (book.ownerId !== currentOwner.id) {
    return {
      ok: false,
      reason: 'forbidden',
      error: 'Bạn không có quyền xem cuốn sổ của người khác.',
    };
  }
  const entries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []).filter(
    (e) => e.bookId === book.id
  );
  return { ok: true, book, entries };
}

export async function deleteEntryForOwner(
  entryId: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiRequest<{ ok?: boolean; error?: string }>(
    `/entries/${encodeURIComponent(entryId)}`,
    { method: 'DELETE' }
  );
  if (res.reached) {
    return res.status === 200
      ? { ok: true }
      : { ok: false, error: res.data.error || 'Không thể xóa trang lưu bút.' };
  }

  ensureLocalSeedData();
  const currentOwner = await getCurrentOwner();
  if (!currentOwner) return { ok: false, error: 'Chưa đăng nhập.' };
  const entries = readJson<FriendEntry[]>(STORAGE_KEYS.ENTRIES, []);
  const target = entries.find((e) => e.id === entryId);
  if (!target) return { ok: false, error: 'Trang lưu bút không tồn tại.' };
  const books = readJson<KeepsakeBook[]>(STORAGE_KEYS.BOOKS, SEED_BOOKS);
  const book = books.find((b) => b.id === target.bookId);
  if (!book || book.ownerId !== currentOwner.id) {
    return { ok: false, error: 'Không có quyền xóa trang này.' };
  }
  writeJson(
    STORAGE_KEYS.ENTRIES,
    entries.filter((e) => e.id !== entryId)
  );
  return { ok: true };
}
