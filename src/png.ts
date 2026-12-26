// Insert a PNG pHYs chunk after IHDR, replacing any canvas density metadata.
export function at300dpi(url: string) {
  const raw = atob(url.split(",")[1]);
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4);
  view.setUint32(8, 11811);
  view.setUint32(12, 11811);
  chunk[16] = 1;
  let crc = -1;
  for (const byte of chunk.slice(4, 17)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  view.setUint32(17, ~crc);
  let out = raw.slice(0, 33) + String.fromCharCode(...chunk);
  for (let i = 33; i < raw.length;) {
    const size =
      raw.charCodeAt(i) * 16777216 +
      raw.charCodeAt(i + 1) * 65536 +
      raw.charCodeAt(i + 2) * 256 +
      raw.charCodeAt(i + 3) +
      12;
    if (raw.slice(i + 4, i + 8) !== "pHYs") out += raw.slice(i, i + size);
    i += size;
  }
  return "data:image/png;base64," + btoa(out);
}
