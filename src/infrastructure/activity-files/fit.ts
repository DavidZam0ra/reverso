import type { ImportedLap, ImportedWorkout } from "@/domain/activities/imported-workout";
import { ActivityFileError } from "./file-error";
import { readFitSport } from "./fit-sports";

/**
 * Reads the summary of a FIT file: its sessions and laps. A FIT file is a list of records; a definition
 * record says which fields the next data records of its local type have, so unknown ones can be skipped.
 */

/** Seconds from 1970 to the start of FIT time, 31 December 1989. */
const FIT_EPOCH_S = 631_065_600;
const FILE_ID = 0;
const SESSION = 18;
const LAP = 19;
/** A workout has a few hundred laps at most; a broken file could claim millions. */
const MAX_MESSAGES = 5000;

interface FieldDefinition {
  readonly number: number;
  readonly size: number;
  readonly baseType: number;
}

interface MessageDefinition {
  readonly global: number;
  readonly isLittleEndian: boolean;
  readonly fields: readonly FieldDefinition[];
  readonly size: number;
}

/** Value of each field, by its number. Fields without data are left out. */
type Message = ReadonlyMap<number, number>;

function readValue(view: DataView, offset: number, { size, baseType }: FieldDefinition, little: boolean): number | null {
  // The high bit only says that the type has more than one byte.
  switch (baseType & 0x1f) {
    case 0x00: // enum
    case 0x02: // uint8
    case 0x0d: // byte
      return size === 1 ? known(view.getUint8(offset), 0xff) : null;
    case 0x01:
      return size === 1 ? known(view.getInt8(offset), 0x7f) : null;
    case 0x03:
      return size === 2 ? known(view.getInt16(offset, little), 0x7fff) : null;
    case 0x04:
      return size === 2 ? known(view.getUint16(offset, little), 0xffff) : null;
    case 0x05:
      return size === 4 ? known(view.getInt32(offset, little), 0x7fffffff) : null;
    case 0x06:
      return size === 4 ? known(view.getUint32(offset, little), 0xffffffff) : null;
    case 0x0a: // uint8z, uint16z and uint32z use zero for "no data"
      return size === 1 ? known(view.getUint8(offset), 0) : null;
    case 0x0b:
      return size === 2 ? known(view.getUint16(offset, little), 0) : null;
    case 0x0c:
      return size === 4 ? known(view.getUint32(offset, little), 0) : null;
    default:
      return null;
  }
}

const known = (value: number, missing: number) => (value === missing ? null : value);

function readDefinition(view: DataView, start: number, hasDeveloperFields: boolean): { definition: MessageDefinition; end: number } {
  const isLittleEndian = view.getUint8(start + 1) === 0;
  const count = view.getUint8(start + 4);
  let offset = start + 5;
  const fields: FieldDefinition[] = [];
  for (let index = 0; index < count; index += 1, offset += 3) {
    fields.push({ number: view.getUint8(offset), size: view.getUint8(offset + 1), baseType: view.getUint8(offset + 2) });
  }
  let size = fields.reduce((total, field) => total + field.size, 0);
  if (hasDeveloperFields) {
    const developerCount = view.getUint8(offset);
    offset += 1;
    for (let index = 0; index < developerCount; index += 1, offset += 3) size += view.getUint8(offset + 1);
  }
  return { definition: { global: view.getUint16(start + 2, isLittleEndian), isLittleEndian, fields, size }, end: offset };
}

function readMessage(view: DataView, start: number, { fields, isLittleEndian }: MessageDefinition): Message {
  const message = new Map<number, number>();
  let offset = start;
  for (const field of fields) {
    const value = readValue(view, offset, field, isLittleEndian);
    if (value !== null) message.set(field.number, value);
    offset += field.size;
  }
  return message;
}

/** The messages this app uses, in the order of the file. */
function readMessages(view: DataView): { fileId: Message | undefined; sessions: Message[]; laps: Message[] } {
  const headerSize = view.getUint8(0);
  if (view.getUint32(8, false) !== 0x2e464954) throw new ActivityFileError("not a FIT file"); // ".FIT"
  const end = Math.min(headerSize + view.getUint32(4, true), view.byteLength);
  const definitions = new Map<number, MessageDefinition>();
  const found = { [FILE_ID]: [] as Message[], [SESSION]: [] as Message[], [LAP]: [] as Message[] };

  for (let offset = headerSize; offset < end; ) {
    const header = view.getUint8(offset);
    offset += 1;
    const hasCompressedTime = (header & 0x80) !== 0;
    const localType = hasCompressedTime ? (header >> 5) & 0x03 : header & 0x0f;
    if (!hasCompressedTime && (header & 0x40) !== 0) {
      const { definition, end: next } = readDefinition(view, offset, (header & 0x20) !== 0);
      definitions.set(localType, definition);
      offset = next;
      continue;
    }
    const definition = definitions.get(localType);
    if (!definition) throw new ActivityFileError("data without its definition");
    const messages = found[definition.global as keyof typeof found];
    if (messages && messages.length < MAX_MESSAGES) messages.push(readMessage(view, offset, definition));
    offset += definition.size;
  }
  return { fileId: found[FILE_ID][0], sessions: found[SESSION], laps: found[LAP] };
}

const scaled = (message: Message, field: number, scale: number) => {
  const value = message.get(field);
  return value === undefined ? null : value / scale;
};

const LAP_KINDS: Readonly<Record<number, ImportedLap["kind"]>> = { 1: "rest", 2: "warmup", 3: "cooldown", 4: "rest" };

function toLap(lap: Message): ImportedLap {
  return {
    kind: LAP_KINDS[lap.get(23) ?? 0] ?? "active",
    distanceM: scaled(lap, 9, 100),
    durationS: scaled(lap, 8, 1000) ?? scaled(lap, 7, 1000),
    avgHr: lap.get(15) ?? null,
  };
}

/** One workout per session: a triathlon has three. */
export function readFit(bytes: ArrayBuffer): ImportedWorkout[] {
  try {
    const { fileId, sessions, laps } = readMessages(new DataView(bytes));
    // Sports of one file follow each other, and each lap belongs to the last session started before it.
    const starts = sessions.map((session) => session.get(2) ?? Number.NaN);
    return sessions.flatMap((session, index): ImportedWorkout[] => {
      const start = session.get(2);
      if (start === undefined) return [];
      const nextStart = starts[index + 1] ?? Infinity;
      const own = laps.filter((lap) => (lap.get(2) ?? start) >= start && (lap.get(2) ?? start) < nextStart);
      const device = [fileId?.get(1), fileId?.get(2), fileId?.get(3)].map((value) => value ?? 0).join("-");
      return [
        {
          externalId: `fit:${device}:${start}`,
          sport: readFitSport(session.get(5) ?? null, session.get(6) ?? null),
          title: null,
          startedAt: new Date((start + FIT_EPOCH_S) * 1000),
          durationS: scaled(session, 8, 1000) ?? scaled(session, 7, 1000),
          distanceM: scaled(session, 9, 100),
          elevationGainM: session.get(22) ?? null,
          avgHr: session.get(16) ?? null,
          maxHr: session.get(17) ?? null,
          laps: own.map(toLap),
        },
      ];
    });
  } catch (error) {
    if (error instanceof ActivityFileError) throw error;
    // Reading past the end: the file is cut or is not what it says.
    throw new ActivityFileError("broken FIT file");
  }
}
