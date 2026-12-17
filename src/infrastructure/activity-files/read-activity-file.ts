import type { ImportedWorkout } from "@/domain/activities/imported-workout";
import { ActivityFileError } from "./file-error";
import { readFit } from "./fit";
import { readGpx, readTcx, type XmlNode } from "./xml-workouts";

/** Runs in the browser: the file never leaves the device, and it works without coverage. */

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** XML is wordy: a long ride is a few megabytes of text once decompressed. */
const MAX_UNPACKED_BYTES = 40 * 1024 * 1024;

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

function toNode(element: Element): XmlNode {
  const children = [...element.children];
  return {
    // Without the prefix: "gpxtpx:hr" and "ns3:hr" are the same.
    name: element.localName,
    text: children.length === 0 ? (element.textContent ?? "") : "",
    attributes: Object.fromEntries([...element.attributes].map(({ name, value }) => [name, value])),
    children: children.map(toNode),
  };
}

/** DOMParser neither runs scripts nor loads external entities. */
function readXml(text: string): XmlNode {
  // Garmin leaves spaces before the declaration, which XML forbids.
  const document = new DOMParser().parseFromString(text.trimStart(), "application/xml");
  if (document.querySelector("parsererror")) throw new ActivityFileError("broken XML");
  return toNode(document.documentElement);
}

const EXTENSION = /\.(fit|gpx|tcx)(\.gz)?$/i;

export const isActivityFile = (name: string) => EXTENSION.test(name);

/** Throws ActivityFileError when there is no workout that can be read. */
export async function readActivityFile(name: string, data: Blob): Promise<ImportedWorkout[]> {
  const [, extension, isCompressed] = EXTENSION.exec(name) ?? [];
  if (!extension) throw new ActivityFileError("unknown kind of file");
  if (data.size > MAX_FILE_BYTES) throw new ActivityFileError("too big");
  const bytes = isCompressed ? await unpack(data, "gzip", MAX_UNPACKED_BYTES) : await data.arrayBuffer();
  const kind = extension.toLowerCase();
  const workouts = kind === "fit" ? readFit(bytes) : (kind === "gpx" ? readGpx : readTcx)(readXml(new TextDecoder().decode(bytes)));
  if (workouts.length === 0) throw new ActivityFileError("no workouts");
  return workouts;
}
