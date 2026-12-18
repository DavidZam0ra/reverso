import type { ImportedWorkout } from "@/domain/activities/imported-workout";
import { ActivityFileError } from "./file-error";
import { isActivityFile, MAX_FILE_BYTES, readActivityFile } from "./read-activity-file";
import { listZip, readZipEntry, type ZipEntry } from "./zip";

/** Garmin puts the files of the watch in zips inside the export. They are read into memory, so they have a limit. */
const MAX_INNER_ZIP_BYTES = 512 * 1024 * 1024;

export interface HistoryProgress {
  readonly read: number;
  readonly total: number;
}

export interface HistoryFiles {
  readonly workouts: ImportedWorkout[];
  /** Files of workouts that could not be read: broken, too big or of an unknown format. */
  readonly unreadable: number;
}

const baseName = (name: string) => name.slice(name.lastIndexOf("/") + 1);
/** Copies that the Mac adds to a zip, not real files. */
const isHidden = (name: string) => name.startsWith("__MACOSX/") || baseName(name).startsWith(".");
const isWorkout = (entry: ZipEntry) => !isHidden(entry.name) && isActivityFile(baseName(entry.name));
const isInnerZip = (entry: ZipEntry) => !isHidden(entry.name) && /\.zip$/i.test(entry.name);

/**
 * Reads every workout of the export of an account, in the browser: the zip never leaves the device.
 * Throws ActivityFileError when it is not a zip; a file that cannot be read inside it is only counted.
 */
export async function readHistory(zip: Blob, onProgress: (progress: HistoryProgress) => void = () => undefined): Promise<HistoryFiles> {
  const entries = await listZip(zip);
  const inner = await Promise.all(
    entries.filter(isInnerZip).map(async (entry) => {
      try {
        const data = await readZipEntry(zip, entry, MAX_INNER_ZIP_BYTES);
        return { data, entries: (await listZip(data)).filter(isWorkout) };
      } catch {
        return { data: null, entries: [entry] };
      }
    }),
  );
  const sources = [{ data: zip as Blob | null, entries: entries.filter(isWorkout) }, ...inner];
  const total = sources.reduce((sum, { entries: files }) => sum + files.length, 0);
  const workouts: ImportedWorkout[] = [];
  let [read, unreadable] = [0, 0];
  for (const { data, entries: files } of sources) {
    for (const entry of files) {
      try {
        if (!data) throw new ActivityFileError("broken zip");
        workouts.push(...(await readActivityFile(baseName(entry.name), await readZipEntry(data, entry, MAX_FILE_BYTES))));
      } catch {
        unreadable += 1;
      }
      read += 1;
      onProgress({ read, total });
    }
  }
  return { workouts, unreadable };
}
