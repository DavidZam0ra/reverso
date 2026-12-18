import { ActivityFileError } from "./file-error";

/** Decompresses with a limit, so that a small file cannot fill the memory. */
export async function unpack(data: Blob, format: CompressionFormat, maxBytes: number): Promise<ArrayBuffer> {
  const reader = data.stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return await new Blob(chunks).arrayBuffer();
      size += value.byteLength;
      if (size > maxBytes) throw new ActivityFileError("too big once unpacked");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error instanceof ActivityFileError ? error : new ActivityFileError("broken compression");
  }
}
