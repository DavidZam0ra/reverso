/** Small FIT and zip files for the tests. */

export const START = Date.parse("2026-12-17T07:00:00Z");
export const FIT_START = START / 1000 - 631_065_600;

type Field = readonly [number: number, size: 1 | 2 | 4, baseType: number, value: number];

/** Writes a minimal FIT file: a definition and a data record per message. */
export function fitFile(messages: readonly { global: number; fields: readonly Field[] }[]): ArrayBuffer {
  const body: number[] = [];
  const push = (value: number, size: number) => {
    for (let byte = 0; byte < size; byte += 1) body.push(Math.floor(value / 256 ** byte) % 256);
  };
  for (const { global, fields } of messages) {
    body.push(0x40, 0, 0);
    push(global, 2);
    body.push(fields.length, ...fields.flatMap(([number, size, baseType]) => [number, size, baseType]), 0x00);
    for (const [, size, , value] of fields) push(value, size);
  }
  const header = [14, 0x20, 0, 0, body.length % 256, Math.floor(body.length / 256), 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0];
  return new Uint8Array([...header, ...body, 0, 0]).buffer;
}

export const session = (start: number, sport: number) => ({
  global: 18,
  fields: [
    [2, 4, 0x86, start],
    [5, 1, 0x00, sport],
    [6, 1, 0x00, 0],
    [8, 4, 0x86, 1_800_500],
    [9, 4, 0x86, 600_050],
    [16, 1, 0x02, 151],
    [17, 1, 0x02, 0xff],
    [22, 2, 0x84, 43],
  ] as const,
});
export const lap = (start: number, intensity: number, seconds: number) => ({
  global: 19,
  fields: [
    [2, 4, 0x86, start],
    [8, 4, 0x86, seconds * 1000],
    [9, 4, 0x86, 100_000],
    [23, 1, 0x00, intensity],
  ] as const,
});

const encoder = new TextEncoder();
const deflate = async (bytes: Uint8Array) =>
  new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());

/** Writes a zip with the classic fields: enough for the tests, as the zips of the exports are. */
export async function zipOf(files: Record<string, Uint8Array | string>, { isDeflated = true } = {}): Promise<Blob> {
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === "string" ? encoder.encode(content) : content;
    const data = isDeflated ? await deflate(raw) : raw;
    const nameBytes = encoder.encode(name);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(8, isDeflated ? 8 : 0, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, nameBytes.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(10, isDeflated ? 8 : 0, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, raw.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, data);
    directory.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const size = directory.reduce((total, part) => total + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, new Uint8Array(end.buffer)].map((part) => part.slice()));
}
