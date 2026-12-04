export type PaperStyleId = 'plain' | 'cream' | 'grid' | 'blush' | 'dots' | 'lined';

export type FontChoiceId = 'caveat' | 'dancing' | 'patrick' | 'lora' | 'sans';

export type EditorTabId = 'paper-text' | 'mascots' | 'stickers' | 'photos';

export type EditorMode = 'edit' | 'preview';

export type PhotoFrameStyle = 'polaroid' | 'washi' | 'rounded';

export interface BaseCanvasItem {
  id: string;
  /** Tọa độ tâm theo % chiều rộng/cao của trang giấy 3:4 (0 - 100) */
  x: number;
  y: number;
  /** Chiều rộng theo % chiều rộng trang giấy */
  widthPct: number;
  rotation: number;
  zIndex: number;
}

export interface TextCanvasItem extends BaseCanvasItem {
  type: 'text';
  text: string;
  font: FontChoiceId;
  fontSize: number;
  color: string;
  align?: 'left' | 'center' | 'right';
}

export interface AssetCanvasItem extends BaseCanvasItem {
  type: 'asset';
  src: string;
  label: string;
  isJpg?: boolean;
}

export interface PhotoCanvasItem extends BaseCanvasItem {
  type: 'photo';
  src: string;
  caption: string;
  frameStyle: PhotoFrameStyle;
  tapeColor?: string;
}

export type CanvasItem = TextCanvasItem | AssetCanvasItem | PhotoCanvasItem;

export interface ScrapbookPage {
  id: string;
  paperStyle: PaperStyleId;
  items: CanvasItem[];
}

export interface PaperStyleOption {
  id: PaperStyleId;
  label: string;
  swatchClass: string;
  featured?: boolean;
}

export interface FontOption {
  id: FontChoiceId;
  label: string;
  fontFamily: string;
}

export interface InkColorOption {
  id: string;
  label: string;
  hex: string;
}

export interface AssetCatalogItem {
  id: string;
  label: string;
  src: string;
  category: 'mascot' | 'accessory' | 'sticker' | 'flower';
  accessorySlot?: 'head' | 'eyes';
  isJpg?: boolean;
  defaultWidthPct: number;
}

export interface SoundCloudTrack {
  url: string;
  title: string;
  coverUrl: string | null;
}

export interface OwnerAccount {
  id: string;
  name: string;
  email: string;
  password: string;
}

export interface KeepsakeBook {
  id: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  title: string;
  subtitle: string;
  backdropColor: string;
  createdAt: string;
}

export interface FriendEntry {
  id: string;
  bookId: string;
  senderName: string;
  message: string;
  page: ScrapbookPage;
  music: SoundCloudTrack | null;
  createdAt: string;
}

export type AppRoute =
  | { kind: 'solo' }
  | { kind: 'share'; slug: string }
  | { kind: 'owner' }
  | { kind: 'reader'; bookId: string };
