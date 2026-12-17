/** The file is not a workout that can be read. The UI explains it; nothing of the file goes to the logs. */
export class ActivityFileError extends Error {
  override readonly name = "ActivityFileError";
}
