// B1 Pro, https://github.com/iscarelli/niimbot-web-bluetooth/blob/main/docs/protocol-v4.md
const service = "e7810a71-73ae-499d-8c15-faa9aef0c3f2";
const characteristic = "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f";
interface Bitmap {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

interface PendingReply {
  reply: number;
  resolve: (data: number[]) => void;
  reject: (error: Error) => void;
}

export type Printer = Awaited<ReturnType<typeof connect>>;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const word = (n: number) => [n >> 8, n & 255];
export function frame(cmd: number, data: number[]) {
  const body = [cmd, data.length, ...data];
  return Uint8Array.from([85, 85, ...body, body.reduce((a, b) => a ^ b), 170, 170]);
}
export function* rows({ width, height, data }: Bitmap) {
  let previous: Uint8Array,
    run = 0,
    count = 0;
  const packet = (y: number) =>
    count
      ? frame(0x85, [...word(y - run), 0, count & 255, count >> 8, run, ...previous])
      : frame(0x84, [...word(y - run), run]);
  for (let y = 0; y < height; y++) {
    const line = new Uint8Array(Math.ceil(width / 8));
    let black = 0;
    for (let x = 0; x < width; x++)
      if (!data[(y * width + x) * 4]) {
        line[x >> 3] |= 128 >> (x % 8);
        black++;
      }
    if (run && run < 200 && line.every((v, i) => v === previous[i])) {
      run++;
      continue;
    }
    if (run) yield packet(y);
    previous = line;
    count = black;
    run = 1;
  }
  if (run) yield packet(height);
}

export async function connect(onClose: () => void, log: (text: string) => void = () => {}) {
  if (!navigator.bluetooth) throw Error("Use Chrome or Edge on HTTPS or localhost for Bluetooth.");
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ namePrefix: "B1" }],
    optionalServices: [service],
  });
  const gatt = device.gatt;
  if (!gatt) throw Error("The printer has no Bluetooth GATT server.");
  let closed = false;
  const disconnect = () => {
    closed = true;
    gatt.disconnect();
  };
  let stage = "GATT";
  const report = (text: string) => {
    stage = text;
    log(text);
  };
  const hex = (n: number) => "0x" + n.toString(16).padStart(2, "0");
  let abortWrite: ((error: Error) => void) | undefined;
  let pending: PendingReply | undefined;
  const buffer: number[] = [];
  device.addEventListener(
    "gattserverdisconnected",
    () => {
      const failure = Error("Disconnected during " + stage);
      abortWrite?.(failure);
      pending?.reject(failure);
      if (!closed) log(failure.message);
      onClose();
    },
    { once: true },
  );
  try {
    const server = await gatt.connect();
    const port = await (await server.getPrimaryService(service)).getCharacteristic(characteristic);
    port.addEventListener("characteristicvaluechanged", () => {
      const value = port.value;
      if (!value) return;
      buffer.push(...new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      while (buffer.length >= 7) {
        if (buffer[0] !== 85 || buffer[1] !== 85) {
          buffer.shift();
          continue;
        }
        const length = buffer[3] + 7;
        if (buffer.length < length) return;
        const msg = buffer.splice(0, length),
          data = msg.slice(4, -3);
        if (!frame(msg[2], data).every((v, i) => v === msg[i])) continue;
        if (msg[2] !== pending?.reply)
          log("Device " + hex(msg[2]) + " · " + data.slice(0, 6).join(" "));
        if (msg[2] === pending?.reply) pending.resolve(data);
      }
    });
    await port.startNotifications();
    async function write(bytes: Uint8Array<ArrayBuffer>) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          port.writeValueWithoutResponse(bytes),
          new Promise((_, reject) => {
            abortWrite = reject;
            timeout = setTimeout(() => reject(Error("BLE write stalled during " + stage)), 5000);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
        abortWrite = undefined;
      }
    }
    async function ask(cmd: number, reply: number, data = [1]) {
      report("Send " + hex(cmd) + " · awaiting " + hex(reply));
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const response = new Promise<number[]>((resolve, reject) => {
          pending = { reply, resolve, reject };
          timer = setTimeout(() => reject(Error("Timeout during " + stage)), 10000);
        });
        const bytes = frame(cmd, data);
        const [result] = await Promise.all([
          response,
          write(cmd === 193 ? Uint8Array.of(3, ...bytes) : bytes),
        ]);
        log("Received " + hex(reply) + " · " + result.slice(0, 6).join(" "));
        return result;
      } finally {
        clearTimeout(timer);
        pending = undefined;
      }
    }
    await ask(193, 194);
    await ask(165, 181);
    const id = await ask(64, 72, [8]);
    if (id[0] !== 16 || id[1] !== 1) throw Error("Expected a NIIMBOT B1 Pro (4097).");
    return {
      disconnect,
      async print(image: Bitmap, density: number, copies: number) {
        report("Print " + image.width + " × " + image.height + " dots · " + copies + " copies");
        await ask(33, 49, [density]);
        await ask(35, 51);
        await ask(1, 2, [...word(copies), 0, 0, 0, 0, 0, 1, 0]);
        await write(frame(163, [1]));
        await sleep(30);
        await ask(19, 20, [
          ...word(image.height),
          ...word(Math.ceil(image.width / 8) * 8),
          ...word(copies),
          0,
          0,
          0,
          0,
          0,
          0,
          0,
        ]);
        let sent = 0;
        for (const row of rows(image)) {
          if (sent++ % 20 === 0)
            report("Uploading row " + (row[4] * 256 + row[5] + 1) + " / " + image.height);
          await write(row);
          await sleep(10);
        }
        report("Uploaded " + image.height + " rows");
        await sleep(120);
        await ask(227, 228);
        const end = Date.now() + 25000 + copies * 10000;
        while (Date.now() < end) {
          await sleep(250);
          const [hi, lo] = await ask(163, 179);
          if (hi * 256 + lo >= copies) {
            await ask(243, 244);
            return;
          }
        }
        throw Error("Print completion unconfirmed. Check printer before retrying.");
      },
    };
  } catch (error) {
    disconnect();
    throw error;
  }
}
