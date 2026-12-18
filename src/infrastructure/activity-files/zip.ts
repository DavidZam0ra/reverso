import { ActivityFileError } from "./file-error";
import { unpack } from "./unpack";

/** A file inside a zip, as its central directory describes it. */
export interface ZipEntry {
  readonly name: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly size: number;
  readonly headerOffset: number;
  readonly isEncrypted: boolean;
}

const STORED = 0;
const DEFLATED = 8;
const END_SIGNATURE = 0x06054b50;
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50;
const ZIP64_END_SIGNATURE = 0x06064b50;
const ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const ZIP64_EXTRA = 0x0001;
/** The end record, plus the longest comment a zip can have. */
const MAX_TAIL_BYTES = 22 + 0xffff;
/** More than any export of years of workouts. */
export const MAX_ENTRIES = 100_000;
const MAX_DIRECTORY_BYTES = 64 * 1024 * 1024;

const view = async (data: Blob, start: number, end: number) => new DataView(await data.slice(start, end).arrayBuffer());
const u64 = (bytes: DataView, at: number) => Number(bytes.getBigUint64(at, true));

async function directoryOf(data: Blob): Promise<{ offset: number; size: number; count: number }> {
  const tailStart = Math.max(0, data.size - MAX_TAIL_BYTES);
  const tail = await view(data, tailStart, data.size);
  let end = -1;
  for (let at = tail.byteLength - 22; at >= 0; at -= 1) {
    if (tail.getUint32(at, true) === END_SIGNATURE) {
      end = at;
      break;
    }
  }
  if (end < 0) throw new ActivityFileError("not a zip");
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (count !== 0xffff && size !== 0xffffffff && offset !== 0xffffffff) return { offset, size, count };

  // Zip64: a big export, with more files or bytes than the classic fields hold.
  const locatorAt = tailStart + end - 20;
  const locator = await view(data, locatorAt, locatorAt + 20);
  if (locatorAt < 0 || locator.getUint32(0, true) !== ZIP64_LOCATOR_SIGNATURE) throw new ActivityFileError("broken zip");
  const recordAt = u64(locator, 8);
  const record = await view(data, recordAt, recordAt + 56);
  if (record.byteLength < 56 || record.getUint32(0, true) !== ZIP64_END_SIGNATURE) throw new ActivityFileError("broken zip");
  return { count: u64(record, 32), size: u64(record, 40), offset: u64(record, 48) };
}

/** The sizes that do not fit in 32 bits are in an extra field, in this order. */
function readZip64(extra: DataView, values: { size: number; compressedSize: number; headerOffset: number }) {
  for (let at = 0; at + 4 <= extra.byteLength; ) {
    const [id, length] = [extra.getUint16(at, true), extra.getUint16(at + 2, true)];
    if (id === ZIP64_EXTRA) {
      let field = at + 4;
      for (const key of ["size", "compressedSize", "headerOffset"] as const) {
        if (values[key] !== 0xffffffff) continue;
        if (field + 8 > at + 4 + length) throw new ActivityFileError("broken zip");
        values[key] = u64(extra, field);
        field += 8;
      }
      return values;
    }
    at += 4 + length;
  }
  return values;
}

/** Reads only the list of files: the zip can be of gigabytes and stays on the disk. */
export async function listZip(data: Blob): Promise<ZipEntry[]> {
  const { offset, size, count } = await directoryOf(data);
  if (count > MAX_ENTRIES) throw new ActivityFileError("too many files");
  if (size > MAX_DIRECTORY_BYTES || offset + size > data.size) throw new ActivityFileError("broken zip");
  const directory = await view(data, offset, offset + size);
  const names = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let at = 0; entries.length < count; ) {
    if (at + 46 > directory.byteLength || directory.getUint32(at, true) !== ENTRY_SIGNATURE) throw new ActivityFileError("broken zip");
    const [nameLength, extraLength, commentLength] = [28, 30, 32].map((field) => directory.getUint16(at + field, true)) as [number, number, number];
    const nameStart = directory.byteOffset + at + 46;
    if (at + 46 + nameLength + extraLength > directory.byteLength) throw new ActivityFileError("broken zip");
    const extra = new DataView(directory.buffer, nameStart + nameLength, extraLength);
    const sizes = readZip64(extra, {
      compressedSize: directory.getUint32(at + 20, true),
      size: directory.getUint32(at + 24, true),
      headerOffset: directory.getUint32(at + 42, true),
    });
    entries.push({
      name: names.decode(new Uint8Array(directory.buffer, nameStart, nameLength)),
      method: directory.getUint16(at + 10, true),
      isEncrypted: (directory.getUint16(at + 8, true) & 1) === 1,
      ...sizes,
    });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** The content of one file, never bigger than `maxBytes` whatever the zip says. */
export async function readZipEntry(data: Blob, entry: ZipEntry, maxBytes: number): Promise<Blob> {
  if (entry.isEncrypted || (entry.method !== STORED && entry.method !== DEFLATED)) throw new ActivityFileError("unsupported zip entry");
  const header = await view(data, entry.headerOffset, entry.headerOffset + 30);
  if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL_SIGNATURE) throw new ActivityFileError("broken zip");
  const start = entry.headerOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const end = start + entry.compressedSize;
  if (end > data.size) throw new ActivityFileError("broken zip");
  const content = data.slice(start, end);
  if (entry.method === STORED) {
    if (content.size > maxBytes) throw new ActivityFileError("too big once unpacked");
    return content;
  }
  return new Blob([await unpack(content, "deflate-raw", maxBytes)]);
}
