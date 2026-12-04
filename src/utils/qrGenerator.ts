/**
 * Trình tạo mã QR chuẩn ISO/IEC 18004 (Byte mode, ECC Level L, Version 1–6)
 * hoạt động hoàn toàn offline để tạo mã QR SVG quét được trên điện thoại.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array<number>(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Bảng thông số ECC Level L cho Version 1..6 (Byte mode)
const VERSION_SPECS: Record<
  number,
  { totalCodewords: number; ecPerBlock: number; blocks: number[]; align: number[] }
> = {
  1: { totalCodewords: 26, ecPerBlock: 7, blocks: [19], align: [] },
  2: { totalCodewords: 44, ecPerBlock: 10, blocks: [34], align: [6, 18] },
  3: { totalCodewords: 70, ecPerBlock: 15, blocks: [55], align: [6, 22] },
  4: { totalCodewords: 100, ecPerBlock: 20, blocks: [80], align: [6, 26] },
  5: { totalCodewords: 134, ecPerBlock: 26, blocks: [108], align: [6, 30] },
  6: { totalCodewords: 172, ecPerBlock: 18, blocks: [68, 68], align: [6, 34] },
};

function selectVersion(byteLen: number): number {
  for (let v = 1; v <= 6; v++) {
    const spec = VERSION_SPECS[v];
    const dataCw = spec.blocks.reduce((a, b) => a + b, 0);
    // Header: 4 bits mode + 8 bits length = 12 bits -> max payload bytes
    const capacity = Math.floor((dataCw * 8 - 12) / 8);
    if (byteLen <= capacity) return v;
  }
  return 6;
}

function buildBitStream(bytes: Uint8Array, version: number): number[] {
  const spec = VERSION_SPECS[version];
  const dataCw = spec.blocks.reduce((a, b) => a + b, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator (0100) + length (8 bits for V1..V9)
  pushBits(0b0100, 4);
  const maxBytes = Math.min(bytes.length, Math.floor((dataCw * 8 - 12) / 8));
  pushBits(maxBytes, 8);
  for (let i = 0; i < maxBytes; i++) pushBits(bytes[i], 8);

  // Terminator up to 4 zeros
  const totalBits = dataCw * 8;
  for (let i = 0; i < 4 && bits.length < totalBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const padBytes = [0xec, 0x11];
  let pIdx = 0;
  while (bits.length < totalBits) {
    pushBits(padBytes[pIdx % 2], 8);
    pIdx++;
  }

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  return codewords;
}

function interleaveBlocks(codewords: number[], version: number): number[] {
  const spec = VERSION_SPECS[version];
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const len of spec.blocks) {
    const blk = codewords.slice(offset, offset + len);
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, spec.ecPerBlock));
    offset += len;
  }
  const result: number[] = [];
  const maxData = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxData; i++) {
    for (const blk of dataBlocks) if (i < blk.length) result.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) if (i < blk.length) result.push(blk[i]);
  }
  return result;
}

function computeFormatBits(mask: number): number {
  // ECC Level L = 01
  const data = (0b01 << 3) | mask;
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= gen << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

export function generateQrMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  const version = selectVersion(bytes.length);
  const size = 17 + version * 4;
  const codewords = interleaveBlocks(buildBitStream(bytes, version), version);

  const modules: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array<boolean | null>(size).fill(null)
  );
  const isFunc: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  const setFunc = (r: number, c: number, val: boolean) => {
    modules[r][c] = val;
    isFunc[r][c] = true;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Alignment patterns (V2..V6)
  const align = VERSION_SPECS[version].align;
  if (align.length >= 2) {
    const pos = align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const val =
          Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
        setFunc(pos + dr, pos + dc, val);
      }
    }
  }

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = true;
      isFunc[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = true;
    if (i >= size - 7) isFunc[i][8] = true;
  }

  // Place data bits zig-zag upward/downward
  const dataBits: boolean[] = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) dataBits.push(((cw >> b) & 1) === 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[row][c]) {
          modules[row][c] = bitIdx < dataBits.length ? dataBits[bitIdx++] : false;
        }
      }
    }
    upward = !upward;
  }

  // Mask 0: (r + c) % 2 == 0 (ổn định và cân bằng tốt)
  const mask = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunc[r][c] && (r + c) % 2 === 0) {
        modules[r][c] = !modules[r][c];
      }
    }
  }

  // Write format bits
  const fmt = computeFormatBits(mask);
  for (let i = 0; i < 15; i++) {
    const bit = ((fmt >> i) & 1) === 1;
    if (i < 6) modules[i][8] = bit;
    else if (i < 8) modules[i + 1][8] = bit;
    else modules[size - 15 + i][8] = bit;

    if (i < 8) modules[8][size - 1 - i] = bit;
    else if (i < 9) modules[8][15 - i] = bit;
    else modules[8][14 - i] = bit;
  }

  return modules.map((row) => row.map((cell) => Boolean(cell)));
}
