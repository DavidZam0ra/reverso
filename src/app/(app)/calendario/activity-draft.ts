import type { CatalogSport } from "@/application/ports/profile-repository";
import { activityPayloadSchema, MAX_REPS_PER_BLOCK, type RecordPayload } from "@/application/sync/record-payloads";
import type { Activity, ActivityBlock, ActivityRep, StrengthSet } from "@/domain/activities/activity";
import { formatDuration } from "@/domain/metrics/duration";
import type { SportFamily } from "@/domain/sports/sport-family";
import { DraftError, metersPerUnit, readDuration, readNumber, toText } from "./session-draft";

/** What was done, as the user types it. */
export type ActivityBlockDraft = Readonly<Record<"label" | "reps" | "distance" | "times" | "rest", string>>;
export type SetDraft = Readonly<Record<"reps" | "weight" | "duration" | "rpe" | "rest", string>>;

export interface ExerciseDraft {
  readonly exerciseId: string;
  readonly sets: readonly SetDraft[];
}

type TextField = "title" | "distance" | "duration" | "elevation" | "avgHr" | "maxHr" | "rpe" | "feeling" | "notes";

export interface ActivityDraft extends Readonly<Record<TextField, string>> {
  readonly localDate: string;
  readonly sportId: string;
  readonly extra: Readonly<Record<string, string | boolean>>;
  readonly blocks: readonly ActivityBlockDraft[];
  readonly exercises: readonly ExerciseDraft[];
}

/** An activity without the id the form never touches. */
export type ActivityBase = Omit<Activity, "id">;
type DraftSport = Pick<CatalogSport, "family" | "extraFields">;

export const EMPTY_ACTIVITY_BLOCK: ActivityBlockDraft = { label: "", reps: "", distance: "", times: "", rest: "" };
export const EMPTY_SET: SetDraft = { reps: "", weight: "", duration: "", rpe: "", rest: "" };

const numberText = (value: number | null) => (value === null ? "" : toText(value));
const timeText = (value: number | null) => (value === null ? "" : formatDuration(value));

/** One text when all are the same; otherwise all of them, as in the paper log: "4:49 4:45 4:45". */
function listText(texts: readonly string[]): string {
  const [first = ""] = texts;
  if (texts.every((text) => text === first)) return first;
  // A gap would move the next ones to another repetition.
  return texts.map((text) => text || "-").join(" ");
}

function toBlockDraft({ label, restS, reps }: ActivityBlock): ActivityBlockDraft {
  return {
    label: label ?? "",
    reps: reps.length > 1 ? String(reps.length) : "",
    distance: listText(reps.map(({ distanceM }) => numberText(distanceM === null ? null : Math.round(distanceM)))),
    times: listText(reps.map(({ durationS }) => timeText(durationS))),
    rest: timeText(restS),
  };
}

function toSetDraft(set: StrengthSet): SetDraft {
  return {
    reps: numberText(set.reps),
    weight: numberText(set.weightKg),
    duration: timeText(set.durationS),
    rpe: numberText(set.rpe),
    rest: timeText(set.restS),
  };
}

/** Sets in a row of the same exercise go together. */
function toExercises(sets: readonly StrengthSet[]): ExerciseDraft[] {
  const exercises: { exerciseId: string; sets: SetDraft[] }[] = [];
  for (const set of sets) {
    const last = exercises.at(-1);
    if (last?.exerciseId === set.exerciseId) last.sets.push(toSetDraft(set));
    else exercises.push({ exerciseId: set.exerciseId, sets: [toSetDraft(set)] });
  }
  return exercises;
}

export function toActivityDraft(activity: ActivityBase, family: SportFamily): ActivityDraft {
  return {
    localDate: activity.localDate,
    sportId: activity.sportId,
    title: activity.title ?? "",
    distance:
      activity.distanceM === null ? "" : toText(Math.round(activity.distanceM) / metersPerUnit(family)),
    duration: timeText(activity.durationS),
    elevation: numberText(activity.elevationGainM === null ? null : Math.round(activity.elevationGainM)),
    avgHr: numberText(activity.avgHr),
    maxHr: numberText(activity.maxHr),
    rpe: numberText(activity.rpe),
    feeling: numberText(activity.feeling),
    notes: activity.notes ?? "",
    extra: Object.fromEntries(
      Object.entries(activity.extra).map(([key, value]) => [key, typeof value === "number" ? toText(value) : value]),
    ),
    blocks: activity.blocks.map(toBlockDraft),
    exercises: toExercises(activity.sets),
  };
}

/** Keeps the distance when the new sport is read in another unit: 1,8 km are 1800 m in the pool. */
export function changeSport(draft: ActivityDraft, sportId: string, from: SportFamily, to: SportFamily): ActivityDraft {
  const ratio = metersPerUnit(from) / metersPerUnit(to);
  const changed = { ...draft, sportId, extra: {} };
  if (ratio === 1) return changed;
  try {
    const distance = readNumber(draft.distance, "Distancia");
    return distance === null ? changed : { ...changed, distance: toText(distance * ratio) };
  } catch {
    return changed;
  }
}

export function hasActivityDetail({ localDate: _day, sportId: _sport, extra, blocks, exercises, ...texts }: ActivityDraft): boolean {
  return Object.values(texts).some(Boolean) || Object.values(extra).some(Boolean) || blocks.length + exercises.length > 0;
}

/** Zero means "none" here: a bar without weight, a route without climbs. */
const readAmount = (text: string, field: string) => (/^0+([.,]0+)?$/.test(text.trim()) ? null : readNumber(text, field));

function readCount(text: string, field: string): number | null {
  const count = readAmount(text, field);
  if (count !== null && !Number.isInteger(count)) throw new DraftError(`Revisa «${field}»: escribe un número entero.`);
  return count;
}

/** "4:49 4:45 4:45", "4'49\" | 4'45\"" or "4:49, 4:45". "-" is a repetition without the data. */
const splitList = (text: string) => text.split(/[\s/|;]+|,(?=\s|$)/).filter(Boolean);

function hasSameReps(draft: ActivityBlockDraft, block: ActivityBlock): boolean {
  const before = toBlockDraft(block);
  return before.reps === draft.reps && before.distance === draft.distance && before.times === draft.times;
}

/** `previous` is the block in the same place, while none has been added or removed. */
function readReps(
  draft: ActivityBlockDraft,
  previous: ActivityBlock | undefined,
  allPrevious: readonly ActivityBlock[],
): readonly ActivityRep[] {
  // Untouched: the watch knew tenths of a second and heart rates that the text does not show.
  const untouched = [...(previous ? [previous] : []), ...allPrevious].find((block) => hasSameReps(draft, block));
  if (untouched) return untouched.reps;

  const distances = splitList(draft.distance).map((text) => (text === "-" ? null : readNumber(text, "Distancia de la serie")));
  // "45" is a sprint when there is a distance and three quarters of an hour of bag work when there is not.
  const bareUnitS = distances.length > 0 ? 1 : 60;
  const times = splitList(draft.times).map((text) => (text === "-" ? null : readDuration(text, "Tiempos", bareUnitS)));
  const typed = readCount(draft.reps, "Repeticiones");
  const count = Math.max(typed ?? 0, distances.length, times.length);
  if (count > MAX_REPS_PER_BLOCK) throw new DraftError(`Una serie admite ${MAX_REPS_PER_BLOCK} repeticiones como mucho.`);
  if (typed !== null && typed < Math.max(distances.length, times.length)) {
    throw new DraftError("Hay más tiempos o distancias que repeticiones. Revisa la serie.");
  }
  // One value alone is the same for all of them.
  const at = (values: readonly (number | null)[], index: number) => (values.length === 1 ? values[0] : values[index]) ?? null;
  return Array.from({ length: count }, (_, index) => ({
    distanceM: at(distances, index),
    durationS: at(times, index),
    avgHr: previous?.reps.length === count ? (previous.reps[index]?.avgHr ?? null) : null,
  }));
}

function readBlocks(drafts: readonly ActivityBlockDraft[], previous: readonly ActivityBlock[]): ActivityBlock[] {
  const isSameList = drafts.length === previous.length;
  return drafts.map((draft, index) => ({
    label: draft.label.trim() || null,
    restS: readDuration(draft.rest, "Descanso", 1),
    reps: readReps(draft, isSameList ? previous[index] : undefined, previous),
  }));
}

const isEmptyBlock = ({ label, reps }: ActivityBlock) => label === null && reps.length === 0;

function readSet(exerciseId: string, draft: SetDraft): StrengthSet {
  const rpe = readNumber(draft.rpe, "Esfuerzo");
  if (rpe !== null && (rpe < 1 || rpe > 10)) throw new DraftError("El esfuerzo va del 1 al 10.");
  return {
    exerciseId,
    reps: readCount(draft.reps, "Repeticiones"),
    weightKg: readAmount(draft.weight, "Peso"),
    durationS: readDuration(draft.duration, "Tiempo", 1),
    rpe,
    restS: readDuration(draft.rest, "Descanso", 1),
  };
}

function readExtra(draft: ActivityDraft, { extraFields }: DraftSport): Record<string, number | boolean> {
  const values: Record<string, number | boolean> = {};
  for (const { key, type, label } of extraFields) {
    const typed = draft.extra[key];
    const value = type === "bool" ? typed === true : typeof typed === "string" && readCount(typed, label);
    if (value) values[key] = value;
  }
  return values;
}

/** Throws a DraftError with a message for the user. What the form does not show is kept from `base`. */
export function readActivityDraft(
  draft: ActivityDraft,
  sport: DraftSport,
  base: ActivityBase,
  plannedSessionId: string | null,
): RecordPayload<"activities"> {
  const before = toActivityDraft(base, sport.family);
  /** An untouched text keeps the exact value, which can have more decimals than the text. */
  const read = <T>(field: TextField, previous: T, parse: (text: string) => T): T =>
    draft[field] === before[field] ? previous : parse(draft[field]);

  const payload = activityPayloadSchema.safeParse({
    ...base,
    plannedSessionId,
    localDate: draft.localDate,
    sportId: draft.sportId,
    title: draft.title,
    durationS: read("duration", base.durationS, (text) => readDuration(text, "Duración", 60)),
    distanceM: read("distance", base.distanceM, (text) => {
      const distance = readNumber(text, "Distancia");
      return distance === null ? null : Math.round(distance * metersPerUnit(sport.family) * 100) / 100;
    }),
    elevationGainM: read("elevation", base.elevationGainM, (text) => readAmount(text, "Desnivel")),
    avgHr: read("avgHr", base.avgHr, (text) => readCount(text, "Pulso medio")),
    maxHr: read("maxHr", base.maxHr, (text) => readCount(text, "Pulso máximo")),
    rpe: readCount(draft.rpe, "Esfuerzo"),
    feeling: readCount(draft.feeling, "Sensaciones"),
    notes: draft.notes,
    extra: readExtra(draft, sport),
    blocks: readBlocks(draft.blocks, base.blocks).filter((block) => !isEmptyBlock(block)),
    sets: draft.exercises.flatMap(({ exerciseId, sets }) => sets.map((set) => readSet(exerciseId, set))),
  });
  if (!payload.success) throw new DraftError("Hay un dato fuera de lo normal. Revisa el día y las cantidades.");
  return payload.data;
}
