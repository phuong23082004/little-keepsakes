import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = path.resolve(ROOT_DIR, process.env.DB_PATH || 'data/keepsakes.db');
const UPLOAD_DIR = path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'data/uploads');
const DIST_DIR = path.resolve(ROOT_DIR, process.env.DIST_DIR || 'dist');

const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const useTurso = Boolean(TURSO_DATABASE_URL && TURSO_AUTH_TOKEN);

function toTursoPipelineUrl(rawUrl) {
  const httpsBase = rawUrl.replace(/^(libsql|turso):\/\//i, 'https://').replace(/\/+$/, '');
  return `${httpsBase}/v2/pipeline`;
}

function encodeHranaArg(value) {
  if (value === null || value === undefined) return { type: 'null' };
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { type: 'integer', value: String(value) }
      : { type: 'float', value };
  }
  if (typeof value === 'boolean') {
    return { type: 'integer', value: value ? '1' : '0' };
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return { type: 'blob', base64: Buffer.from(value).toString('base64') };
  }
  return { type: 'text', value: String(value) };
}

function decodeHranaCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer' || cell.type === 'float') return Number(cell.value);
  if (cell.type === 'blob') return Buffer.from(cell.base64, 'base64');
  return cell.value ?? null;
}

function createDatabaseAdapter() {
  if (useTurso) {
    const pipelineUrl = toTursoPipelineUrl(TURSO_DATABASE_URL);

    async function batch(statements) {
      const res = await fetch(pipelineUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TURSO_AUTH_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            ...statements.map((stmt) => ({
              type: 'execute',
              stmt: {
                sql: stmt.sql,
                args: (stmt.params || []).map(encodeHranaArg),
              },
            })),
            { type: 'close' },
          ],
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Turso HTTP ${res.status}: ${text || res.statusText}`);
      }

      const payload = await res.json();
      const results = Array.isArray(payload.results) ? payload.results : [];
      return statements.map((_, idx) => {
        const item = results[idx];
        if (!item) throw new Error('Thiếu phản hồi từ Turso pipeline.');
        if (item.type === 'error') {
          throw new Error(item.error?.message || 'Lỗi truy vấn Turso SQL.');
        }
        const execResult = item.response?.result || { cols: [], rows: [] };
        const cols = execResult.cols || [];
        const rows = (execResult.rows || []).map((rowCells) => {
          const record = {};
          for (let i = 0; i < cols.length; i++) {
            record[cols[i].name] = decodeHranaCell(rowCells[i]);
          }
          return record;
        });
        return {
          rows,
          affectedRowCount: Number(execResult.affected_row_count || 0),
        };
      });
    }

    return {
      engine: 'turso-libsql',
      async execStatements(sqlList) {
        await batch(sqlList.map((sql) => ({ sql, params: [] })));
      },
      async get(sql, ...params) {
        const [result] = await batch([{ sql, params }]);
        return result.rows[0];
      },
      async all(sql, ...params) {
        const [result] = await batch([{ sql, params }]);
        return result.rows;
      },
      async run(sql, ...params) {
        const [result] = await batch([{ sql, params }]);
        return result;
      },
      batch,
    };
  }

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const localDb = new DatabaseSync(DB_PATH);
  localDb.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
  `);

  return {
    engine: 'sqlite-wal',
    async execStatements(sqlList) {
      for (const sql of sqlList) {
        localDb.exec(sql);
      }
    },
    async get(sql, ...params) {
      return localDb.prepare(sql).get(...params);
    },
    async all(sql, ...params) {
      return localDb.prepare(sql).all(...params);
    },
    async run(sql, ...params) {
      return localDb.prepare(sql).run(...params);
    },
    async batch(statements) {
      return statements.map((stmt) => ({
        rows: [],
        info: localDb.prepare(stmt.sql).run(...(stmt.params || [])),
      }));
    },
  };
}

const db = createDatabaseAdapter();

async function ensureSchema() {
  await db.execStatements([
    `CREATE TABLE IF NOT EXISTS owners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      owner_name TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      backdrop_color TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      page_json TEXT NOT NULL,
      music_json TEXT,
      client_token TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  ]);

  try {
    await db.run('ALTER TABLE entries ADD COLUMN client_token TEXT');
  } catch {
    // Cột đã tồn tại trên DB cũ
  }
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, expectedHex] = String(storedHash).split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// Xóa tài khoản mẫu cũ (nếu từng tồn tại trên DB cũ) để mọi người dùng bắt buộc tự đăng ký
async function purgeDemoOwnerAccount() {
  const done = await db.get("SELECT value FROM meta WHERE key = 'seed_version'");
  if (done?.value === 'v3-no-demo-owner') return;

  await db.run(
    "DELETE FROM owners WHERE id = 'owner-demo' OR LOWER(email) = 'minhanh@example.com'"
  );
  await db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('seed_version', 'v3-no-demo-owner')");
}

// Tạo bộ 3 cuốn sổ mẫu riêng cho chủ sổ mới khi đăng ký tài khoản
async function seedStarterCatalogForNewOwner(ownerId, ownerName) {
  const tag = crypto.randomBytes(4).toString('hex');
  const bookSummerId = `book-summer-${tag}`;
  const bookLettersId = `book-letters-${tag}`;
  const bookYouthId = `book-youth-${tag}`;

  const sampleBeachSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#DCECEE"/><stop offset="100%" stop-color="#B8DCEA"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#65B2D6"/><stop offset="100%" stop-color="#4A92B5"/></linearGradient><linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2E4D9"/><stop offset="100%" stop-color="#E4CDBB"/></linearGradient></defs><rect width="400" height="165" fill="url(#sky)"/><circle cx="315" cy="58" r="24" fill="#FFF7DF" opacity="0.9"/><rect y="160" width="400" height="72" fill="url(#sea)"/><path d="M0 228 Q100 218 200 228 T400 226 L400 320 L0 320 Z" fill="url(#sand)"/><path d="M25 225 Q120 215 215 225 T395 223" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.7"/></svg>`
  )}`;

  const sampleSunsetSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 320"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E6C6BE"/><stop offset="55%" stop-color="#F2E4D9"/><stop offset="100%" stop-color="#DCECEE"/></linearGradient></defs><rect width="360" height="320" fill="url(#dusk)"/><path d="M0 195 L90 140 L185 190 L275 130 L360 185 L360 320 L0 320 Z" fill="#9BBEC9" opacity="0.65"/><path d="M0 230 L130 185 L235 225 L360 190 L360 320 L0 320 Z" fill="#65B2D6" opacity="0.45"/><circle cx="180" cy="112" r="28" fill="#FFF5DF"/></svg>`
  )}`;

  const pageOne = {
    id: 'page-seed-1',
    paperStyle: 'cream',
    items: [
      {
        id: 's1-top',
        type: 'text',
        x: 46,
        y: 8,
        widthPct: 68,
        rotation: 0,
        zIndex: 1,
        text: 'NHỮNG NGÀY MONG MÃI KHÔNG PHAI',
        font: 'sans',
        fontSize: 10,
        color: '#84786E',
        align: 'center',
      },
      {
        id: 's1-title',
        type: 'text',
        x: 50,
        y: 15,
        widthPct: 78,
        rotation: 0,
        zIndex: 2,
        text: 'chút phép màu mùa hè',
        font: 'caveat',
        fontSize: 32,
        color: '#433A33',
        align: 'center',
      },
      {
        id: 's1-photo-1',
        type: 'photo',
        x: 37,
        y: 44,
        widthPct: 48,
        rotation: -4,
        zIndex: 3,
        src: sampleBeachSvg,
        caption: 'nắng vàng & chút vị mặn biển',
        frameStyle: 'polaroid',
        tapeColor: '#B8D8E6',
      },
      {
        id: 's1-note',
        type: 'text',
        x: 78,
        y: 41,
        widthPct: 32,
        rotation: 0,
        zIndex: 4,
        text: '♡\ncảm ơn vì mùa hè rực rỡ nhất!',
        font: 'caveat',
        fontSize: 17,
        color: '#9C6F71',
        align: 'center',
      },
      {
        id: 's1-photo-2',
        type: 'photo',
        x: 68,
        y: 69,
        widthPct: 36,
        rotation: 5,
        zIndex: 5,
        src: sampleSunsetSvg,
        caption: 'góc nhỏ bình yên ♡',
        frameStyle: 'washi',
        tapeColor: '#E8C5BA',
      },
      {
        id: 's1-quote',
        type: 'text',
        x: 29,
        y: 69,
        widthPct: 44,
        rotation: 0,
        zIndex: 6,
        text: 'Chẳng cần kế hoạch,\nchỉ có chúng ta và biển xanh.',
        font: 'caveat',
        fontSize: 19,
        color: '#433A33',
        align: 'left',
      },
      {
        id: 's1-m1',
        type: 'asset',
        x: 20,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 7,
        src: '/assets/mascots/chiikawa.png',
        label: 'Chiikawa',
      },
      {
        id: 's1-m2',
        type: 'asset',
        x: 36,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 8,
        src: '/assets/mascots/usagi.png',
        label: 'Usagi',
      },
      {
        id: 's1-m3',
        type: 'asset',
        x: 52,
        y: 88,
        widthPct: 14,
        rotation: 0,
        zIndex: 9,
        src: '/assets/mascots/hachiware.png',
        label: 'Hachiware',
      },
    ],
  };

  const pageTwo = {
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
  };

  const pageThree = {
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
  };

  const sampleMountainSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#DCECEE"/><stop offset="100%" stop-color="#F2E4D9"/></linearGradient></defs><rect width="400" height="300" fill="url(#s)"/><path d="M0 215 L100 120 L210 195 L305 110 L400 190 L400 300 L0 300 Z" fill="#89B4C4" opacity="0.7"/><path d="M0 245 L140 175 L255 230 L400 185 L400 300 L0 300 Z" fill="#65B2D6" opacity="0.45"/><circle cx="310" cy="64" r="22" fill="#FFF7DF"/></svg>`
  )}`;

  const sampleSchoolSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F2E4D9"/><stop offset="100%" stop-color="#DCECEE"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><rect x="75" y="120" width="250" height="120" rx="8" fill="#FFFDF9" stroke="#D5C7B8" stroke-width="3"/><polygon points="55,125 200,60 345,125" fill="#E0A59B"/><rect x="175" y="175" width="50" height="65" rx="4" fill="#65B2D6" opacity="0.75"/><circle cx="200" cy="100" r="14" fill="#FFF6DC"/></svg>`
  )}`;

  const bookSql =
    'INSERT INTO books (id, slug, owner_id, owner_name, title, subtitle, backdrop_color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
  const entrySql =
    'INSERT INTO entries (id, book_id, sender_name, message, page_json, music_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)';

  const queuedStatements = [
    {
      sql: bookSql,
      params: [
        bookSummerId,
        `mua-he-con-mai-${tag}`,
        ownerId,
        ownerName,
        'Mùa hè còn mãi.',
        'Những khoảnh khắc nắng vàng cùng hội bạn thân',
        '#DCECEE',
        '2026-06-15T10:00:00.000Z',
      ],
    },
    {
      sql: bookSql,
      params: [
        bookLettersId,
        `nhung-la-thu-gui-ha-${tag}`,
        ownerId,
        ownerName,
        'Những lá thư gửi Hạ',
        'Cuốn sổ lưu bút sinh nhật đầy ắp yêu thương',
        '#EFE6DE',
        '2026-08-02T09:00:00.000Z',
      ],
    },
    {
      sql: bookSql,
      params: [
        bookYouthId,
        `ky-yeu-thanh-xuan-12a1-${tag}`,
        ownerId,
        ownerName,
        'Kỷ yếu thanh xuân 12A1',
        'Những ngày cuối cấp đầy tiếng cười dưới sân trường',
        '#F2E2E4',
        '2026-05-20T08:00:00.000Z',
      ],
    },
    {
      sql: entrySql,
      params: [
        `entry-${tag}-1`,
        bookSummerId,
        'Thảo Vy',
        'Cảm ơn cậu vì một mùa hè rực rỡ nhất!',
        JSON.stringify({ ...pageOne, id: `page-${tag}-1` }),
        JSON.stringify({
          url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
          title: 'Gió mùa hè — những ngày êm đềm',
          coverUrl: null,
        }),
        '2026-06-16T14:20:00.000Z',
      ],
    },
    {
      sql: entrySql,
      params: [
        `entry-${tag}-2`,
        bookSummerId,
        'Hoàng Nam',
        'Chúc tụi mình mãi giữ được sự vô tư như bây giờ nhé.',
        JSON.stringify({ ...pageTwo, id: `page-${tag}-2` }),
        JSON.stringify({
          url: 'https://soundcloud.com/monstercat/sets/monstercat-lofi',
          title: 'Chiều nắng nhẹ trên đồi thông',
          coverUrl: null,
        }),
        '2026-06-17T08:15:00.000Z',
      ],
    },
    {
      sql: entrySql,
      params: [
        `entry-${tag}-3`,
        bookLettersId,
        'Khánh Linh',
        'Chúc mừng sinh nhật tuổi mới thật nhiều niềm vui!',
        JSON.stringify({ ...pageThree, id: `page-${tag}-3` }),
        null,
        '2026-08-03T11:30:00.000Z',
      ],
    },
  ];

  const bookIdMap = {
    'book-summer': bookSummerId,
    'book-letters': bookLettersId,
    'book-youth': bookYouthId,
  };
  let seq = 3;
  const insertIgnore = {
    run: (_seedId, rawBookId, senderName, message, pageJson, musicJson, createdAt) => {
      seq += 1;
      queuedStatements.push({
        sql: entrySql,
        params: [
          `entry-${tag}-${seq}`,
          bookIdMap[rawBookId] || rawBookId,
          senderName,
          message,
          pageJson,
          musicJson,
          createdAt,
        ],
      });
    },
  };

  // Thêm trang 3 & 4 cho "Mùa hè còn mãi."
  insertIgnore.run(
    'entry-seed-4',
    'book-summer',
    'Bảo Ngọc',
    'Giữ lại từng khoảnh khắc nhỏ bé nhưng thật dịu dàng bên nhau.',
    JSON.stringify({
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
          src: sampleMountainSvg,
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
    }),
    JSON.stringify({
      url: 'https://soundcloud.com/lofi-girl-328882353/morning-coffee',
      title: 'Sương sớm Đà Lạt — tách trà ấm',
      coverUrl: null,
    }),
    '2026-06-18T16:40:00.000Z'
  );

  insertIgnore.run(
    'entry-seed-5',
    'book-summer',
    'Minh Khôi',
    'Hẹn mùa hè năm sau lại đi cùng nhau một chuyến nữa nha!',
    JSON.stringify({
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
    }),
    null,
    '2026-06-19T09:10:00.000Z'
  );

  // Thêm trang 2 & 3 cho "Những lá thư gửi Hạ"
  insertIgnore.run(
    'entry-seed-6',
    'book-letters',
    'Gia Huy',
    'Tuổi mới thật nhiều bình an và nụ cười rạng rỡ nhé!',
    JSON.stringify({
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
    }),
    JSON.stringify({
      url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
      title: 'Khúc hát dịu dàng ngày sinh nhật',
      coverUrl: null,
    }),
    '2026-08-04T15:00:00.000Z'
  );

  insertIgnore.run(
    'entry-seed-7',
    'book-letters',
    'Thanh Trúc',
    'Gửi bó hoa tím nhỏ thay lời chúc chân thành nhất!',
    JSON.stringify({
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
    }),
    JSON.stringify({
      url: 'https://soundcloud.com/monstercat/sets/monstercat-lofi',
      title: 'Ánh nắng ban mai nhẹ nhàng',
      coverUrl: null,
    }),
    '2026-08-05T10:15:00.000Z'
  );

  // Thêm 2 trang mẫu cho cuốn "Kỷ yếu thanh xuân 12A1"
  insertIgnore.run(
    'entry-seed-8',
    'book-youth',
    'Hải Đăng',
    'Mãi nhớ những buổi trực nhật và tiếng trống trường tan học!',
    JSON.stringify({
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
          src: sampleSchoolSvg,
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
    }),
    JSON.stringify({
      url: 'https://soundcloud.com/lofi-girl-328882353/1-am-study-session',
      title: 'Tháng năm rực rỡ dưới tán phượng',
      coverUrl: null,
    }),
    '2026-05-21T11:00:00.000Z'
  );

  insertIgnore.run(
    'entry-seed-9',
    'book-youth',
    'Thu Hà',
    'Chúc cả lớp mình đều đỗ nguyện vọng mơ ước nhé!',
    JSON.stringify({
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
    }),
    null,
    '2026-05-22T14:30:00.000Z'
  );

  await db.batch(queuedStatements);
}

async function initDatabase() {
  await ensureSchema();
  await purgeDemoOwnerAccount();
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(payload);
}

async function readJsonBody(req, maxBytes = 18 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function saveDataUrlImage(dataUrl) {
  if (typeof dataUrl !== 'string') return dataUrl;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return dataUrl;
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const base64Data = match[2];
  const filename = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  if (useTurso) {
    await db.run(
      'INSERT OR REPLACE INTO media (id, mime, data_base64, created_at) VALUES (?, ?, ?, ?)',
      filename,
      mime,
      base64Data,
      new Date().toISOString()
    );
  } else {
    const buf = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
  }

  return `/uploads/${filename}`;
}

async function persistEmbeddedMedia(page, music) {
  const cleanItems = Array.isArray(page?.items)
    ? await Promise.all(
        page.items.map(async (item) => {
          if ((item.type === 'photo' || item.type === 'asset') && typeof item.src === 'string') {
            return { ...item, src: await saveDataUrlImage(item.src) };
          }
          return item;
        })
      )
    : [];

  const cleanPage = {
    ...page,
    items: cleanItems,
  };

  const cleanMusic = music
    ? {
        ...music,
        coverUrl: music.coverUrl ? await saveDataUrlImage(music.coverUrl) : null,
      }
    : null;

  return { cleanPage, cleanMusic };
}

async function getAuthenticatedOwner(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const row = await db.get(
    `SELECT o.id, o.name, o.email
     FROM sessions s
     JOIN owners o ON o.id = s.owner_id
     WHERE s.token = ?`,
    token
  );
  return row || null;
}

function toSlug(title) {
  const base = String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base || 'so-luu-but'}-${crypto.randomBytes(2).toString('hex')}`;
}

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveStaticFile(res, filePath, cacheControl = 'public, max-age=3600') {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_MAP[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      });
      res.end();
      return;
    }

    // 1. Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        engine: db.engine,
        uptimeSec: Math.round(process.uptime()),
      });
      return;
    }

    // 2. Đăng ký / Đăng nhập / Phiên chủ sổ
    if (req.method === 'POST' && pathname === '/api/auth/signup') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!name || !email || password.length < 4) {
        sendJson(res, 400, {
          error: 'Vui lòng nhập đầy đủ tên, email và mật khẩu (tối thiểu 4 ký tự).',
        });
        return;
      }
      const exists = await db.get('SELECT id FROM owners WHERE email = ?', email);
      if (exists) {
        sendJson(res, 409, { error: 'Email này đã được đăng ký trước đó.' });
        return;
      }
      const ownerId = `owner-${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      await db.run(
        'INSERT INTO owners (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        ownerId,
        name,
        email,
        hashPassword(password),
        now
      );

      const token = crypto.randomBytes(24).toString('hex');
      await db.run(
        'INSERT INTO sessions (token, owner_id, created_at) VALUES (?, ?, ?)',
        token,
        ownerId,
        now
      );
      await seedStarterCatalogForNewOwner(ownerId, name);
      sendJson(res, 201, { token, owner: { id: ownerId, name, email } });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/signin') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const owner = await db.get(
        'SELECT id, name, email, password_hash FROM owners WHERE email = ?',
        email
      );
      if (!owner || !verifyPassword(password, owner.password_hash)) {
        sendJson(res, 401, { error: 'Email hoặc mật khẩu chưa chính xác.' });
        return;
      }
      const token = crypto.randomBytes(24).toString('hex');
      await db.run(
        'INSERT INTO sessions (token, owner_id, created_at) VALUES (?, ?, ?)',
        token,
        owner.id,
        new Date().toISOString()
      );
      sendJson(res, 200, {
        token,
        owner: { id: owner.id, name: owner.name, email: owner.email },
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/signout') {
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      if (token) await db.run('DELETE FROM sessions WHERE token = ?', token);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const owner = await getAuthenticatedOwner(req);
      if (!owner) {
        sendJson(res, 401, { error: 'Chưa đăng nhập.' });
        return;
      }
      sendJson(res, 200, { owner });
      return;
    }

    // 3. API Chủ sổ (bắt buộc đăng nhập & kiểm tra quyền sở hữu)
    if (req.method === 'GET' && pathname === '/api/books') {
      const owner = await getAuthenticatedOwner(req);
      if (!owner) {
        sendJson(res, 401, { error: 'Cần đăng nhập tài khoản chủ sổ.' });
        return;
      }
      const rows = await db.all(
        `SELECT b.*,
           (SELECT COUNT(*) FROM entries e WHERE e.book_id = b.id) AS entry_count,
           (SELECT e.page_json FROM entries e WHERE e.book_id = b.id ORDER BY e.created_at ASC LIMIT 1) AS cover_page_json
         FROM books b
         WHERE b.owner_id = ?
         ORDER BY b.created_at DESC`,
        owner.id
      );

      const books = rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        ownerId: r.owner_id,
        ownerName: r.owner_name,
        title: r.title,
        subtitle: r.subtitle,
        backdropColor: r.backdrop_color,
        createdAt: r.created_at,
        entryCount: Number(r.entry_count || 0),
        coverPage: r.cover_page_json ? JSON.parse(r.cover_page_json) : null,
      }));
      sendJson(res, 200, { books });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/books') {
      const owner = await getAuthenticatedOwner(req);
      if (!owner) {
        sendJson(res, 401, { error: 'Cần đăng nhập tài khoản chủ sổ.' });
        return;
      }
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim() || 'Cuốn sổ lưu bút mới';
      const subtitle =
        String(body.subtitle || '').trim() || 'Lưu giữ những trang kỷ niệm đáng nhớ';
      const backdropColor = String(body.backdropColor || '#DCECEE');
      const id = `book-${crypto.randomBytes(5).toString('hex')}`;
      const slug = toSlug(title);
      const createdAt = new Date().toISOString();

      await db.run(
        'INSERT INTO books (id, slug, owner_id, owner_name, title, subtitle, backdrop_color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        slug,
        owner.id,
        owner.name,
        title,
        subtitle,
        backdropColor,
        createdAt
      );

      sendJson(res, 201, {
        book: {
          id,
          slug,
          ownerId: owner.id,
          ownerName: owner.name,
          title,
          subtitle,
          backdropColor,
          createdAt,
          entryCount: 0,
          coverPage: null,
        },
      });
      return;
    }

    const bookDetailMatch = pathname.match(/^\/api\/books\/([^/]+)$/);
    if (req.method === 'GET' && bookDetailMatch) {
      const owner = await getAuthenticatedOwner(req);
      if (!owner) {
        sendJson(res, 401, { error: 'Bạn cần đăng nhập để đọc cuốn sổ này.' });
        return;
      }
      const bookId = bookDetailMatch[1];
      const bookRow = await db.get('SELECT * FROM books WHERE id = ?', bookId);
      if (!bookRow) {
        sendJson(res, 404, { error: 'Không tìm thấy cuốn sổ.' });
        return;
      }
      if (bookRow.owner_id !== owner.id) {
        sendJson(res, 403, { error: 'Bạn không có quyền xem cuốn sổ này.' });
        return;
      }
      const entryRows = await db.all(
        'SELECT * FROM entries WHERE book_id = ? ORDER BY created_at ASC',
        bookId
      );

      sendJson(res, 200, {
        book: {
          id: bookRow.id,
          slug: bookRow.slug,
          ownerId: bookRow.owner_id,
          ownerName: bookRow.owner_name,
          title: bookRow.title,
          subtitle: bookRow.subtitle,
          backdropColor: bookRow.backdrop_color,
          createdAt: bookRow.created_at,
        },
        entries: entryRows.map((e) => ({
          id: e.id,
          bookId: e.book_id,
          senderName: e.sender_name,
          message: e.message,
          page: JSON.parse(e.page_json),
          music: e.music_json ? JSON.parse(e.music_json) : null,
          createdAt: e.created_at,
        })),
      });
      return;
    }

    const entryDeleteMatch = pathname.match(/^\/api\/entries\/([^/]+)$/);
    if (req.method === 'DELETE' && entryDeleteMatch) {
      const owner = await getAuthenticatedOwner(req);
      if (!owner) {
        sendJson(res, 401, { error: 'Cần đăng nhập chủ sổ để xóa trang.' });
        return;
      }
      const entryId = entryDeleteMatch[1];
      const row = await db.get(
        `SELECT e.id, b.owner_id
         FROM entries e
         JOIN books b ON b.id = e.book_id
         WHERE e.id = ?`,
        entryId
      );
      if (!row) {
        sendJson(res, 404, { error: 'Trang lưu bút không tồn tại.' });
        return;
      }
      if (row.owner_id !== owner.id) {
        sendJson(res, 403, { error: 'Bạn không có quyền xóa trang này.' });
        return;
      }
      await db.run('DELETE FROM entries WHERE id = ?', entryId);
      sendJson(res, 200, { ok: true });
      return;
    }

    // 4. API công khai cho bạn bè gửi lưu bút (TUYỆT ĐỐI KHÔNG TRẢ VỀ DANH SÁCH ENTRIES)
    const publicBookMatch = pathname.match(/^\/api\/public\/books\/([^/]+)$/);
    if (req.method === 'GET' && publicBookMatch) {
      const slug = publicBookMatch[1];
      const r = await db.get('SELECT * FROM books WHERE slug = ?', slug);
      if (!r) {
        sendJson(res, 404, { error: 'Không tìm thấy cuốn sổ.' });
        return;
      }
      sendJson(res, 200, {
        book: {
          id: r.id,
          slug: r.slug,
          ownerId: r.owner_id,
          ownerName: r.owner_name,
          title: r.title,
          subtitle: r.subtitle,
          backdropColor: r.backdrop_color,
          createdAt: r.created_at,
        },
      });
      return;
    }

    const publicMyEntryMatch = pathname.match(/^\/api\/public\/books\/([^/]+)\/my-entry$/);
    if (req.method === 'GET' && publicMyEntryMatch) {
      const slug = publicMyEntryMatch[1];
      const clientToken = String(reqUrl.searchParams.get('clientToken') || '').trim();
      const bookRow = await db.get('SELECT id FROM books WHERE slug = ?', slug);
      if (!bookRow) {
        sendJson(res, 404, { error: 'Không tìm thấy cuốn sổ.' });
        return;
      }
      if (!clientToken) {
        sendJson(res, 200, { entry: null });
        return;
      }
      const existing = await db.get(
        'SELECT * FROM entries WHERE book_id = ? AND client_token = ? ORDER BY created_at DESC LIMIT 1',
        bookRow.id,
        clientToken
      );
      sendJson(res, 200, {
        entry: existing
          ? {
              id: existing.id,
              bookId: existing.book_id,
              senderName: existing.sender_name,
              message: existing.message,
              page: JSON.parse(existing.page_json),
              music: existing.music_json ? JSON.parse(existing.music_json) : null,
              createdAt: existing.created_at,
            }
          : null,
      });
      return;
    }

    const publicSubmitMatch = pathname.match(/^\/api\/public\/books\/([^/]+)\/entries$/);
    if (req.method === 'POST' && publicSubmitMatch) {
      const slug = publicSubmitMatch[1];
      const bookRow = await db.get('SELECT * FROM books WHERE slug = ?', slug);
      if (!bookRow) {
        sendJson(res, 404, { error: 'Không tìm thấy cuốn sổ.' });
        return;
      }
      const body = await readJsonBody(req);
      const senderName = String(body.senderName || '').trim();
      const message = String(body.message || '').trim();
      const clientToken = String(body.clientToken || '').trim() || null;
      const replaceExisting = Boolean(body.replaceExisting);

      if (!senderName) {
        sendJson(res, 400, { error: 'Vui lòng nhập tên người gửi.' });
        return;
      }

      const existing = clientToken
        ? await db.get(
            'SELECT * FROM entries WHERE book_id = ? AND client_token = ? LIMIT 1',
            bookRow.id,
            clientToken
          )
        : null;

      if (existing && !replaceExisting) {
        sendJson(res, 409, {
          error: 'Mỗi người bạn chỉ được gửi 1 trang lưu bút cho cuốn sổ này.',
          existingEntry: {
            id: existing.id,
            bookId: existing.book_id,
            senderName: existing.sender_name,
            message: existing.message,
            page: JSON.parse(existing.page_json),
            music: existing.music_json ? JSON.parse(existing.music_json) : null,
            createdAt: existing.created_at,
          },
        });
        return;
      }

      const { cleanPage, cleanMusic } = await persistEmbeddedMedia(body.page, body.music);
      const createdAt = new Date().toISOString();

      if (existing && replaceExisting) {
        await db.run(
          'UPDATE entries SET sender_name = ?, message = ?, page_json = ?, music_json = ?, created_at = ? WHERE id = ?',
          senderName,
          message,
          JSON.stringify(cleanPage),
          cleanMusic ? JSON.stringify(cleanMusic) : null,
          createdAt,
          existing.id
        );

        sendJson(res, 200, {
          entry: {
            id: existing.id,
            bookId: bookRow.id,
            senderName,
            message,
            page: cleanPage,
            music: cleanMusic,
            createdAt,
          },
        });
        return;
      }

      const entryId = `entry-${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        'INSERT INTO entries (id, book_id, sender_name, message, page_json, music_json, client_token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        entryId,
        bookRow.id,
        senderName,
        message,
        JSON.stringify(cleanPage),
        cleanMusic ? JSON.stringify(cleanMusic) : null,
        clientToken,
        createdAt
      );

      sendJson(res, 201, {
        entry: {
          id: entryId,
          bookId: bookRow.id,
          senderName,
          message,
          page: cleanPage,
          music: cleanMusic,
          createdAt,
        },
      });
      return;
    }

    // 5. Upload ảnh riêng lẻ -> trả về URL /uploads/...
    if (req.method === 'POST' && pathname === '/api/upload') {
      const body = await readJsonBody(req);
      const url = await saveDataUrlImage(body.dataUrl);
      sendJson(res, 201, { url });
      return;
    }

    // 6. Phục vụ ảnh đã upload (/uploads/... từ ổ đĩa hoặc bảng media trong Turso)
    if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
      const safeName = path.basename(pathname);
      const filePath = path.join(UPLOAD_DIR, safeName);
      if (!useTurso && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        serveStaticFile(res, filePath, 'public, max-age=31536000, immutable');
        return;
      }
      const mediaRow = await db.get(
        'SELECT mime, data_base64 FROM media WHERE id = ?',
        safeName
      );
      if (mediaRow && mediaRow.data_base64) {
        const buf = Buffer.from(mediaRow.data_base64, 'base64');
        res.writeHead(200, {
          'Content-Type': mediaRow.mime || 'image/png',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Length': buf.length,
        });
        res.end(buf);
        return;
      }
      sendJson(res, 404, { error: 'Không tìm thấy ảnh.' });
      return;
    }

    // 7. Phục vụ bản build tĩnh (dist/) trong chế độ production full-stack
    if (req.method === 'GET' && fs.existsSync(DIST_DIR)) {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const candidate = path.resolve(DIST_DIR, rel);
      if (
        candidate.startsWith(DIST_DIR) &&
        fs.existsSync(candidate) &&
        fs.statSync(candidate).isFile()
      ) {
        const isHtml = path.extname(candidate).toLowerCase() === '.html';
        const isHashedBundle = /^assets\/.+\.(js|css)$/i.test(rel);
        const cacheControl = isHtml
          ? 'no-store, no-cache, must-revalidate'
          : isHashedBundle
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600';
        serveStaticFile(res, candidate, cacheControl);
        return;
      }
      const indexHtml = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexHtml)) {
        serveStaticFile(res, indexHtml, 'no-store, no-cache, must-revalidate');
        return;
      }
    }

    sendJson(res, 404, { error: 'Endpoint không tồn tại.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ.';
    sendJson(res, msg === 'PAYLOAD_TOO_LARGE' ? 413 : 500, { error: msg });
  }
});

initDatabase()
  .then(() => {
    server.listen(PORT, HOST, () => {
      const storageDesc = useTurso
        ? `Turso libSQL (${toTursoPipelineUrl(TURSO_DATABASE_URL)})`
        : `SQLite WAL (${DB_PATH})`;
      console.log(
        `[little-keepsakes] Persistent API ready at http://localhost:${PORT} (${storageDesc})`
      );
    });
  })
  .catch((err) => {
    console.error('[little-keepsakes] Failed to initialize database:', err);
    process.exit(1);
  });
