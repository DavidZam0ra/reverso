import type { TrainingHistory } from "@/application/ports/training-history";
import type { Activity, ActivityBlock, ActivityRep, ActivitySource, StrengthSet } from "@/domain/activities/activity";
import { formatDuration } from "@/domain/metrics/duration";
import { calculateTrainingLoad } from "@/domain/metrics/training-load";

type Names = ReadonlyMap<string, string>;
type Cell = string | number | null;

/** Spreadsheets in Spanish split columns by semicolon, and need the mark to read the accents. */
const BYTE_ORDER_MARK = "\uFEFF";
const SEPARATOR = ";";
const LINE_END = "\r\n";

const SOURCES: Record<ActivitySource, string> = {
  manual: "A mano",
  voice: "Voz",
  text: "Texto",
  fit_upload: "Archivo",
  garmin: "Garmin",
  huawei: "Huawei",
  apple: "Apple",
};

const HEADER = [
  "Fecha",
  "Deporte",
  "Título",
  "Duración",
  "Minutos",
  "Distancia (km)",
  "Desnivel (m)",
  "FC media",
  "FC máxima",
  "RPE",
  "Sensaciones",
  "Esfuerzo (RPE × min)",
  "Series",
  "Notas",
  "Origen",
];

const decimal = (value: number, digits: number) => String(Number(value.toFixed(digits))).replace(".", ",");
const scaled = (value: number | null, divisor: number, digits: number) =>
  value === null ? null : decimal(value / divisor, digits);
const joined = (parts: readonly (string | null)[], separator: string) => parts.filter(Boolean).join(separator);

/** A cell that starts like a formula would run when the file is opened: the quote makes it text. */
export function csvCell(value: Cell): string {
  const text = value === null ? "" : String(value);
  const safe = /^\s*[=+\-@\t\r]/.test(text) && !/^-?\d+(,\d+)?$/.test(text) ? `'${text}` : text;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const csvLine = (cells: readonly Cell[]) => cells.map(csvCell).join(SEPARATOR) + LINE_END;

const repText = ({ distanceM, durationS }: ActivityRep) =>
  joined([distanceM === null ? null : `${decimal(distanceM, 0)} m`, durationS === null ? null : formatDuration(durationS)], " ");

const blockText = ({ label, reps }: ActivityBlock) => joined([label, joined(reps.map(repText), ", ")], ": ");

function setText(set: StrengthSet, exercises: Names): string {
  const amount = [
    set.reps === null ? null : String(set.reps),
    set.weightKg === null ? null : `${decimal(set.weightKg, 2)} kg`,
    set.durationS === null ? null : formatDuration(set.durationS),
  ];
  return joined([exercises.get(set.exerciseId) ?? "Ejercicio", joined(amount, " × ")], " ");
}

function row(activity: Activity, sports: Names, exercises: Names): Cell[] {
  const load = calculateTrainingLoad(activity);
  return [
    activity.localDate,
    sports.get(activity.sportId) ?? null,
    activity.title,
    activity.durationS === null ? null : formatDuration(activity.durationS),
    scaled(activity.durationS, 60, 1),
    scaled(activity.distanceM, 1000, 3),
    scaled(activity.elevationGainM, 1, 0),
    activity.avgHr,
    activity.maxHr,
    activity.rpe,
    activity.feeling,
    load === null ? null : Math.round(load),
    joined([...activity.blocks.map(blockText), ...activity.sets.map((set) => setText(set, exercises))], " | "),
    activity.notes,
    SOURCES[activity.source],
  ];
}

/** The workouts as a spreadsheet, one line each, in pieces. */
export async function* exportTrainings(history: TrainingHistory): AsyncGenerator<string> {
  const [sports, exercises] = await Promise.all([history.sportNames(), history.exerciseNames()]);
  yield BYTE_ORDER_MARK + csvLine(HEADER);
  for await (const page of history.activityPages()) {
    for (const activity of page) yield csvLine(row(activity, sports, exercises));
  }
}
