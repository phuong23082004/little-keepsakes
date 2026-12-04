import type {
  AssetCatalogItem,
  FontOption,
  InkColorOption,
  PaperStyleOption,
  ScrapbookPage,
} from '../types/editor';

export const PAPER_STYLES: PaperStyleOption[] = [
  { id: 'plain', label: 'Trắng trơn', swatchClass: 'paper-plain', featured: true },
  { id: 'cream', label: 'Kem ấm', swatchClass: 'paper-cream', featured: true },
  { id: 'grid', label: 'Kẻ ô', swatchClass: 'paper-grid', featured: true },
  { id: 'blush', label: 'Hồng phấn', swatchClass: 'paper-blush', featured: true },
  { id: 'dots', label: 'Chấm bi', swatchClass: 'paper-dots', featured: false },
  { id: 'lined', label: 'Kẻ dòng', swatchClass: 'paper-lined', featured: false },
];

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'caveat',
    label: 'Mali — nét chữ viết tay',
    fontFamily: '"Mali", "Patrick Hand", cursive',
  },
  {
    id: 'dancing',
    label: 'Dancing Script — nét bay bổng',
    fontFamily: '"Dancing Script", "Mali", cursive',
  },
  {
    id: 'patrick',
    label: 'Patrick Hand — chữ bút lông gọn',
    fontFamily: '"Patrick Hand", "Mali", cursive',
  },
  {
    id: 'lora',
    label: 'Lora — nét chữ trang nhã',
    fontFamily: '"Lora", Georgia, serif',
  },
  {
    id: 'sans',
    label: 'Be Vietnam Pro — chữ gọn gàng',
    fontFamily: '"Be Vietnam Pro", sans-serif',
  },
];

export const INK_COLORS: InkColorOption[] = [
  { id: 'espresso', label: 'Nâu mực ấm', hex: '#433A33' },
  { id: 'sky', label: 'Xanh trời sáng', hex: '#65B2D6' },
  { id: 'rose', label: 'Hồng đất', hex: '#B88688' },
  { id: 'sage', label: 'Xanh rêu dịu', hex: '#6A8E7F' },
  { id: 'sun', label: 'Vàng nắng', hex: '#DFBA5B' },
];

export const MASCOT_ASSETS: AssetCatalogItem[] = [
  {
    id: 'mascot-chiikawa',
    label: 'Chiikawa',
    src: '/assets/mascots/chiikawa.png',
    category: 'mascot',
    defaultWidthPct: 22,
  },
  {
    id: 'mascot-usagi',
    label: 'Usagi',
    src: '/assets/mascots/usagi.png',
    category: 'mascot',
    defaultWidthPct: 20,
  },
  {
    id: 'mascot-hachiware',
    label: 'Hachiware',
    src: '/assets/mascots/hachiware.png',
    category: 'mascot',
    defaultWidthPct: 22,
  },
];

export const ACCESSORY_ASSETS: AssetCatalogItem[] = [
  {
    id: 'acc-hat-chef',
    label: 'Mũ đầu bếp',
    src: '/assets/accessories/hat.png',
    category: 'accessory',
    accessorySlot: 'head',
    defaultWidthPct: 16,
  },
  {
    id: 'acc-hat-blue-bear',
    label: 'Mũ tai gấu xanh',
    src: '/assets/accessories/hat-cap-blue.png',
    category: 'accessory',
    accessorySlot: 'head',
    defaultWidthPct: 16,
  },
  {
    id: 'acc-hat-beret-cream',
    label: 'Mũ nồi nơ kem',
    src: '/assets/accessories/hat-beret-cream.png',
    category: 'accessory',
    accessorySlot: 'head',
    defaultWidthPct: 16,
  },
  {
    id: 'acc-hat-olive',
    label: 'Mũ ngôi sao',
    src: '/assets/accessories/hat (3).png',
    category: 'accessory',
    accessorySlot: 'head',
    defaultWidthPct: 16,
  },
  {
    id: 'acc-hat-spidey',
    label: 'Mũ len đỏ',
    src: '/assets/accessories/hat (4).png',
    category: 'accessory',
    accessorySlot: 'head',
    defaultWidthPct: 16,
  },
  {
    id: 'acc-glass-apple',
    label: 'Kính táo đỏ',
    src: '/assets/accessories/glass.png',
    category: 'accessory',
    accessorySlot: 'eyes',
    defaultWidthPct: 18,
  },
  {
    id: 'acc-glass-sun',
    label: 'Kính râm đen',
    src: '/assets/accessories/glass (2).png',
    category: 'accessory',
    accessorySlot: 'eyes',
    defaultWidthPct: 18,
  },
  {
    id: 'acc-glass-bow',
    label: 'Kính nơ đỏ',
    src: '/assets/accessories/glass (3).png',
    category: 'accessory',
    accessorySlot: 'eyes',
    defaultWidthPct: 18,
  },
  {
    id: 'acc-glass-round',
    label: 'Kính gọng tròn',
    src: '/assets/accessories/glass (4).png',
    category: 'accessory',
    accessorySlot: 'eyes',
    defaultWidthPct: 18,
  },
];

export const STICKER_ASSETS: AssetCatalogItem[] = [
  { id: 'sticker-1', label: 'Usagi hoa hồng', src: '/assets/stickers/sticker (1).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-2', label: 'Cún ngầu', src: '/assets/stickers/sticker (2).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-3', label: 'Thỏ lấp lánh', src: '/assets/stickers/sticker (3).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-4', label: 'Tặng hoa hồng', src: '/assets/stickers/sticker (4).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-5', label: 'Mèo con tặng bánh', src: '/assets/stickers/sticker (5).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-6', label: 'Cún trầm tư', src: '/assets/stickers/sticker (6).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-7', label: 'Cún ôm bó hoa', src: '/assets/stickers/sticker (7).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-8', label: 'Mèo mắt to', src: '/assets/stickers/sticker (8).png', category: 'sticker', defaultWidthPct: 22 },
  { id: 'sticker-9', label: 'Mèo ôm hoa hồng', src: '/assets/stickers/sticker (9).png', category: 'sticker', defaultWidthPct: 22 },
];

export const FLOWER_ASSETS: AssetCatalogItem[] = [
  { id: 'flower-1', label: 'Bó cẩm tú cầu xanh', src: '/assets/flowers/flower (1).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-2', label: 'Bó hoa pastel', src: '/assets/flowers/flower (2).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-3', label: 'Bó hoa mẫu 3', src: '/assets/flowers/flower (3).png', category: 'flower', defaultWidthPct: 22 },
  { id: 'flower-4', label: 'Bó tulip trắng xanh', src: '/assets/flowers/flower (4).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-5', label: 'Bó hoa mẫu 5', src: '/assets/flowers/flower (5).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-6', label: 'Bó hoa mẫu 6', src: '/assets/flowers/flower (6).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-7', label: 'Bó hồng trắng nơ xanh', src: '/assets/flowers/flower (7).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-8', label: 'Bó hoa mẫu 8', src: '/assets/flowers/flower (8).png', category: 'flower', defaultWidthPct: 24 },
  { id: 'flower-9', label: 'Bó hoa tím dịu dàng', src: '/assets/flowers/flower (9).png', category: 'flower', defaultWidthPct: 24 },
];

const SAMPLE_PHOTO_BEACH = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#DCECEE"/>
        <stop offset="100%" stop-color="#B8DCEA"/>
      </linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#65B2D6"/>
        <stop offset="100%" stop-color="#4A92B5"/>
      </linearGradient>
      <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F2E4D9"/>
        <stop offset="100%" stop-color="#E4CDBB"/>
      </linearGradient>
    </defs>
    <rect width="400" height="165" fill="url(#sky)"/>
    <circle cx="315" cy="58" r="24" fill="#FFF7DF" opacity="0.9"/>
    <rect y="160" width="400" height="72" fill="url(#sea)"/>
    <path d="M0 228 Q100 218 200 228 T400 226 L400 320 L0 320 Z" fill="url(#sand)"/>
    <path d="M25 225 Q120 215 215 225 T395 223" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.7"/>
    <circle cx="155" cy="212" r="14" fill="#FFF9F2"/>
    <circle cx="205" cy="216" r="14" fill="#FFF9F2"/>
    <path d="M135 256 Q155 224 175 256" fill="#E8D8C8"/>
    <path d="M185 258 Q205 226 225 258" fill="#DCECEE"/>
  </svg>`
)}`;

const SAMPLE_PHOTO_SUNSET = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 320">
    <defs>
      <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E6C6BE"/>
        <stop offset="55%" stop-color="#F2E4D9"/>
        <stop offset="100%" stop-color="#DCECEE"/>
      </linearGradient>
    </defs>
    <rect width="360" height="320" fill="url(#dusk)"/>
    <path d="M0 195 L90 140 L185 190 L275 130 L360 185 L360 320 L0 320 Z" fill="#9BBEC9" opacity="0.65"/>
    <path d="M0 230 L130 185 L235 225 L360 190 L360 320 L0 320 Z" fill="#65B2D6" opacity="0.45"/>
    <circle cx="180" cy="112" r="28" fill="#FFF5DF"/>
  </svg>`
)}`;

export function createInitialPages(): ScrapbookPage[] {
  return [
    {
      id: 'page-1',
      paperStyle: 'plain',
      items: [],
    },
  ];
}

export function createSampleShowcasePage(): ScrapbookPage {
  return {
    id: 'page-showcase',
    paperStyle: 'cream',
    items: [
      {
        id: 'item-sub-top',
        type: 'text',
        x: 42,
        y: 8,
        widthPct: 60,
        rotation: 0,
        zIndex: 1,
        text: 'NHỮNG NGÀY MONG MÃI KHÔNG PHAI',
        font: 'sans',
        fontSize: 10,
        color: '#84786E',
        align: 'center',
      },
      {
        id: 'item-title',
        type: 'text',
        x: 50,
        y: 15,
        widthPct: 76,
        rotation: 0,
        zIndex: 2,
        text: 'chút phép màu mùa hè',
        font: 'caveat',
        fontSize: 32,
        color: '#433A33',
        align: 'center',
      },
      {
        id: 'item-place',
        type: 'text',
        x: 50,
        y: 21,
        widthPct: 50,
        rotation: 0,
        zIndex: 3,
        text: 'Nha Trang · Tháng 6, 2025',
        font: 'caveat',
        fontSize: 15,
        color: '#84786E',
        align: 'center',
      },
      {
        id: 'item-photo-1',
        type: 'photo',
        x: 37,
        y: 44,
        widthPct: 48,
        rotation: -4,
        zIndex: 4,
        src: SAMPLE_PHOTO_BEACH,
        caption: 'nắng vàng & chút vị mặn biển',
        frameStyle: 'polaroid',
        tapeColor: '#B8D8E6',
      },
      {
        id: 'item-note-side',
        type: 'text',
        x: 79,
        y: 40,
        widthPct: 30,
        rotation: 0,
        zIndex: 5,
        text: '♡\nước gì khoảnh khắc này kéo dài mãi',
        font: 'caveat',
        fontSize: 18,
        color: '#9C6F71',
        align: 'center',
      },
      {
        id: 'item-photo-2',
        type: 'photo',
        x: 68,
        y: 69,
        widthPct: 36,
        rotation: 5,
        zIndex: 6,
        src: SAMPLE_PHOTO_SUNSET,
        caption: 'góc nhỏ bình yên ♡',
        frameStyle: 'washi',
        tapeColor: '#E8C5BA',
      },
      {
        id: 'item-quote',
        type: 'text',
        x: 29,
        y: 69,
        widthPct: 44,
        rotation: 0,
        zIndex: 7,
        text: 'Chẳng cần kế hoạch,\nchỉ có chúng ta và biển xanh.',
        font: 'caveat',
        fontSize: 20,
        color: '#433A33',
        align: 'left',
      },
      {
        id: 'item-mascot-1',
        type: 'asset',
        x: 18,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 8,
        src: '/assets/mascots/chiikawa.png',
        label: 'Chiikawa',
      },
      {
        id: 'item-mascot-2',
        type: 'asset',
        x: 34,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 9,
        src: '/assets/mascots/usagi.png',
        label: 'Usagi',
      },
      {
        id: 'item-mascot-3',
        type: 'asset',
        x: 50,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 10,
        src: '/assets/mascots/hachiware.png',
        label: 'Hachiware',
      },
      {
        id: 'item-footer-note',
        type: 'text',
        x: 73,
        y: 91,
        widthPct: 38,
        rotation: 0,
        zIndex: 11,
        text: 'lưu giữ những ngày đẹp',
        font: 'caveat',
        fontSize: 16,
        color: '#84786E',
        align: 'right',
      },
    ],
  };
}
