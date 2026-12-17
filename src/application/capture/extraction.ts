import { z } from "zod";
import type { CatalogSport } from "@/application/ports/profile-repository";
import { OUTCOME_REASONS } from "@/domain/calendar/calendar";
import { parseDuration } from "@/domain/metrics/duration";
import { convertPace, parsePace } from "@/domain/metrics/pace";
import { type LocalDate, parseLocalDate } from "@/domain/shared/local-date";
import { nameKey } from "@/domain/shared/name-key";
import type { SportFamily } from "@/domain/sports/sport-family";
import { CAPTURE_STATUSES, type CapturedSession } from "./captured-session";

const MAX_SESSIONS = 6;
const MAX_SERIES = 30;
const MAX_TIMES = 100;

/** A value the model got wrong is left out, instead of losing the whole note. */
const lenient = <T extends z.ZodType>(schema: T, description: string) => schema.optional().catch(undefined).describe(description);

const amount = (max: number, description: string) => lenient(z.number().positive().max(max), description);
const whole = (max: number, description: string) => lenient(z.number().int().min(1).max(max), description);
const text = (max: number, description: string) => lenient(z.string().trim().min(1).transform((value) => value.slice(0, max)), description);
const clock = (description: string) => lenient(z.string().max(20), `${description}. Formato m:ss o h:mm:ss, p. ej. "4:49" o "1:20:00"`);

const seriesSchema = z.object({
  label: text(80, 'Nombre de la parte: "calentamiento", "técnica con palas", "saco"'),
  reps: whole(1000, "Repeticiones: 5 en 5×1000"),
  distance_m: amount(2_000_000, "Metros de cada repetición"),
  times: lenient(z.array(z.string().max(20)).max(MAX_TIMES), 'Tiempo de cada repetición, en orden y en m:ss: ["4:49","4:45"]. Uno solo si todas iguales'),
  pace: clock("Ritmo de la serie, en la unidad del deporte"),
  rest: clock("Descanso entre repeticiones"),
});

const exerciseSchema = z.object({
  name: z.string().trim().min(1).max(80).describe("Ejercicio de fuerza. Usa el nombre de la lista si está"),
  sets: z
    .array(
      z.object({
        reps: whole(10_000, "Repeticiones"),
        weight_kg: amount(2000, "Peso en kg"),
        time: clock("Duración, si va por tiempo"),
      }),
    )
    .min(1)
    .max(50)
    .describe("Un elemento por serie: 4×8 a 60 kg son 4 elementos iguales"),
});

const sessionSchema = z.object({
  status: z.enum(CAPTURE_STATUSES).catch("done").describe("done: ya hecho. planned: quiere hacerlo. missed: tocaba y no lo hizo"),
  day: lenient(z.string(), "Fecha AAAA-MM-DD, de la lista de días. Si no lo dice, hoy"),
  sport: lenient(z.string().max(80), "Nombre exacto de la lista de deportes. Omítelo si no se puede saber"),
  as_planned: lenient(z.boolean(), "true solo si dice que hizo lo que tenía planificado, sin detallarlo"),
  title: text(120, 'Resumen corto: "Series a ritmo de 10K", "Rodaje suave"'),
  distance_m: amount(2_000_000, "Distancia total en metros, si la dice"),
  duration: clock("Duración total, si la dice"),
  pace: clock("Ritmo medio de toda la sesión, en la unidad del deporte"),
  elevation_m: amount(50_000, "Desnivel positivo en metros"),
  avg_hr: whole(260, "Pulso medio"),
  max_hr: whole(260, "Pulso máximo"),
  effort: whole(10, "Esfuerzo del 1 al 10, solo si da un número"),
  feeling: whole(10, "Sensaciones del 1 al 10, solo si da un número"),
  notes: text(2000, "Lo demás que cuente: ruta, compañía, material, molestias. Con sus palabras"),
  missed_reason: lenient(z.enum(OUTCOME_REASONS), "Solo en missed. work trabajo, tired cansancio, health salud, weather tiempo, social plan personal"),
  series: lenient(z.array(seriesSchema).max(MAX_SERIES), "Partes o series, en orden. No en fuerza"),
  exercises: lenient(z.array(exerciseSchema).max(MAX_SERIES), "Solo en fuerza"),
});

export const extractionSchema = z.object({ sessions: z.array(sessionSchema).max(MAX_SESSIONS) });

export const EXTRACTION_TOOL = {
  name: "extract_workout_sessions",
  description: "Guarda las sesiones de entrenamiento que aparecen en la nota. Lista vacía si no hay ninguna.",
  parameters: toolParameters(extractionSchema),
};

/** The schema the model sees: what it has to write, without the parts only Zod understands. */
export function toolParameters(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _dialect, ...parameters } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return parameters;
}

type ExtractedSession = z.infer<typeof sessionSchema>;

const secondsOf = (value: string | undefined) => (value && parseDuration(value)) || null;

/** Running is told per km and swimming per 100 m, as in the notebook: "1:38". */
function paceOf(value: string | undefined, family: SportFamily): number | null {
  const pace = value ? parsePace(value, family === "water" ? "100m" : "km") : null;
  return pace && convertPace(pace, "km").seconds;
}

function toCapturedSession(session: ExtractedSession, sports: readonly CatalogSport[], today: LocalDate): CapturedSession {
  const sport = session.sport ? sports.find(({ name }) => nameKey(name) === nameKey(session.sport ?? "")) : undefined;
  const family = sport?.family ?? "other";
  return {
    status: session.status,
    localDate: (session.day && parseLocalDate(session.day)) || today,
    sportId: sport?.id ?? null,
    isAsPlanned: session.as_planned ?? false,
    title: session.title ?? null,
    distanceM: session.distance_m ?? null,
    durationS: secondsOf(session.duration),
    paceSPerKm: paceOf(session.pace, family),
    elevationGainM: session.elevation_m ?? null,
    avgHr: session.avg_hr ?? null,
    maxHr: session.max_hr ?? null,
    rpe: session.effort ?? null,
    feeling: session.feeling ?? null,
    notes: session.notes ?? null,
    missedReason: session.missed_reason ?? null,
    series: (session.series ?? []).map((part) => ({
      label: part.label ?? null,
      reps: part.reps ?? null,
      distanceM: part.distance_m ?? null,
      timesS: (part.times ?? []).flatMap((time) => secondsOf(time) ?? []),
      paceSPerKm: paceOf(part.pace, family),
      restS: secondsOf(part.rest),
    })),
    exercises: (session.exercises ?? []).map(({ name, sets }) => ({
      name,
      sets: sets.map((set) => ({ reps: set.reps ?? null, weightKg: set.weight_kg ?? null, durationS: secondsOf(set.time) })),
    })),
  };
}

/** Null when the model did not write what was asked. */
export function readExtraction(json: string, sports: readonly CatalogSport[], today: LocalDate): CapturedSession[] | null {
  const extraction = extractionSchema.safeParse(parseJson(json));
  return extraction.success ? extraction.data.sessions.map((session) => toCapturedSession(session, sports, today)) : null;
}

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
