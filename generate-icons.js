const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ICON_SIZES = [16, 32, 48, 128];
const BACKGROUND = { r: 0x1d, g: 0x9b, b: 0xf0, a: 0xff };
const FOREGROUND = { r: 0xff, g: 0xff, b: 0xff, a: 0xff };

const LETTER_BITMAPS = {
  S: [
    '01110',
    '10000',
    '10000',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
};

function makeCrcTable() {
  const table = new Uint32Array(256);

  for (let i = 0; i < 256; i += 1) {
    let c = i;

    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }

    table[i] = c >>> 0;
  }

  return table;
}

const CRC_TABLE = makeCrcTable();

function crc32(buffer) {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(data.length, 0);

  const crcBuffer = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuffer, data]));
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([lengthBuffer, typeBuffer, data, crcBuffer]);
}

function setPixel(buffer, size, x, y, color) {
  if (x < 0 || x >= size || y < 0 || y >= size) {
    return;
  }

  const offset = (y * size + x) * 4;
  buffer[offset] = color.r;
  buffer[offset + 1] = color.g;
  buffer[offset + 2] = color.b;
  buffer[offset + 3] = color.a;
}

function fillBackground(buffer, size, color) {
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      setPixel(buffer, size, x, y, color);
    }
  }
}

function drawBitmap(buffer, size, bitmap, startX, startY, scale, color) {
  for (let row = 0; row < bitmap.length; row += 1) {
    for (let col = 0; col < bitmap[row].length; col += 1) {
      if (bitmap[row][col] !== '1') {
        continue;
      }

      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          setPixel(buffer, size, startX + col * scale + dx, startY + row * scale + dy, color);
        }
      }
    }
  }
}

function createImageData(size) {
  const rgba = Buffer.alloc(size * size * 4);
  fillBackground(rgba, size, BACKGROUND);

  const scale = Math.max(1, Math.floor(size / 16));
  const letterWidth = LETTER_BITMAPS.S[0].length * scale;
  const letterHeight = LETTER_BITMAPS.S.length * scale;
  const spacing = Math.max(1, scale);
  const totalWidth = letterWidth * 2 + spacing;
  const startX = Math.floor((size - totalWidth) / 2);
  const startY = Math.floor((size - letterHeight) / 2);

  drawBitmap(rgba, size, LETTER_BITMAPS.S, startX, startY, scale, FOREGROUND);
  drawBitmap(
    rgba,
    size,
    LETTER_BITMAPS.S,
    startX + letterWidth + spacing,
    startY,
    scale,
    FOREGROUND
  );

  const scanlines = Buffer.alloc((size * 4 + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    scanlines[rowStart] = 0;
    rgba.copy(scanlines, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  return scanlines;
}

function createPng(size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(createImageData(size));

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function main() {
  const iconsDir = path.join(__dirname, 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });

  for (const size of ICON_SIZES) {
    fs.writeFileSync(path.join(iconsDir, `${size}.png`), createPng(size));
  }
}

main();
