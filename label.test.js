import test from "node:test";
import assert from "node:assert/strict";
import { frame, rows } from "./src/printer.js";
import { dots, millimeters, printCss } from "./src/units.js";
test("B1 Pro paper and head dimensions", () => {
  assert.deepEqual([50, 48, 30, 25.4].map(dots), [591, 567, 354, 300]);
  for (let i = 94; i < 4135; i++) assert.equal(dots(millimeters(i)), i);
});
test("physical lengths and literal dot counts", () => {
  assert.equal(
    printCss(".w-\\[1in\\] {\n  width: 1in;\n  padding: 72pt 2.54cm 3px;\n}"),
    ".w-\\[1in\\] {\n  width: 300px;\n  padding: 300px 300px 3px;\n}",
  );
});
test("handshake checksum", () =>
  assert.deepEqual([...frame(193, [1])], [85, 85, 193, 1, 1, 193, 170, 170]));
test("MSB first, byte padding and repeated lines", () => {
  const data = new Uint8Array(9 * 4 * 2).fill(255);
  for (const i of [0, 8, 9, 17]) data[4 * i] = 0;
  assert.deepEqual(
    [...rows({ width: 9, height: 2, data })],
    [frame(133, [0, 0, 0, 2, 0, 2, 128, 128])],
  );
});
test("split long blank runs", () => {
  assert.deepEqual(
    [...rows({ width: 1, height: 256, data: new Uint8Array(1024).fill(255) })],
    [frame(132, [0, 0, 200]), frame(132, [0, 200, 56])],
  );
});
import { at300dpi } from "./src/png.js";
import { crc32 } from "node:zlib";
test("PNG stores one valid 300 dpi density chunk", () => {
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const url = at300dpi(png);
  assert.equal(at300dpi(url), url);
  const bytes = Buffer.from(url.split(",")[1], "base64");
  assert.equal(bytes.readUInt32BE(41), 11811);
  assert.equal(bytes.readUInt32BE(50), crc32(bytes.subarray(37, 50)));
});

import { connect } from "./src/printer.js";
test("B1 Pro 40 × 20 mm waits for page completion and keeps GATT connected", async (t) => {
  const port = new EventTarget(),
    device = new EventTarget();
  const commands = [];
  const replies = {
    193: 194,
    165: 181,
    64: 72,
    33: 49,
    35: 51,
    1: 2,
    19: 20,
    227: 228,
    163: 179,
    243: 244,
  };
  let disconnected = false,
    rowsSent = 0;
  device.gatt = {
    disconnect() {
      disconnected = true;
    },
    async connect() {
      return { getPrimaryService: async () => ({ getCharacteristic: async () => port }) };
    },
  };
  navigator.bluetooth = { requestDevice: async () => device };
  t.after(() => delete navigator.bluetooth);
  port.startNotifications = async () => {};
  port.writeValueWithoutResponse = async (bytes) => {
    const cmd = bytes[0] === 3 ? bytes[3] : bytes[2];
    commands.push(cmd);
    if (cmd === 19) assert.deepEqual([...bytes.slice(4, 10)], [0, 236, 1, 216, 0, 1]);
    if (cmd === 133 || cmd === 132) {
      rowsSent += bytes[cmd === 133 ? 9 : 6];
      return;
    }
    if (cmd === 227) assert.equal(rowsSent, 236);
    const data = cmd === 64 ? [16, 1] : cmd === 163 ? [0, 1, 100, 100] : [1];
    port.value = new DataView(frame(replies[cmd], data).buffer);
    port.dispatchEvent(new Event("characteristicvaluechanged"));
  };
  const printer = await connect(() => {});
  const data = new Uint8Array(472 * 236 * 4).fill(255);
  data[0] = 0;
  await printer.print({ width: 472, height: 236, data }, 3, 1);
  assert.deepEqual(commands, [193, 165, 64, 33, 35, 1, 163, 19, 133, 132, 132, 227, 163, 243]);
  assert.equal(disconnected, false);
});
