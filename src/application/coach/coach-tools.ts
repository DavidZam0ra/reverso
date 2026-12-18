import { z } from "zod";
import type { ModelTool } from "@/application/ports/language-model";
import type { CatalogSport } from "@/application/ports/profile-repository";
import type { RecordPayload } from "@/application/sync/record-payloads";
import type { Activity } from "@/domain/activities/activity";
import type { CalendarData } from "@/domain/calendar/calendar";
import { buildCalendarDays } from "@/domain/calendar/calendar-days";
import { checkProposal, type LimitBreak, MAX_DAYS_AHEAD } from "@/domain/coach/proposal-limits";
import { goalFor, goalProgress, goalStanding, sortGoals } from "@/domain/goals/goal-progress";
import { formatDuration } from "@/domain/metrics/duration";
import { calculatePace, convertPace, formatPace, parsePace } from "@/domain/metrics/pace";
import { calculateTrainingLoad } from "@/domain/metrics/training-load";
import { isExemptDay } from "@/domain/sessions/exempt-days";
import { addDays, type LocalDate, parseLocalDate, startOfWeek } from "@/domain/shared/local-date";
import { nameKey } from "@/domain/shared/name-key";
import { cut, toolParameters } from "../ai/model-input";

/** What the coach can read: the weeks loaded for this question. */
export interface CoachData {
  readonly today: LocalDate;
  /** Weeks back the tools can see. */
  readonly from: LocalDate;
  readonly to: LocalDate;
  readonly calendar: CalendarData;
  readonly sports: readonly CatalogSport[];
  readonly exerciseNames: ReadonlyMap<string, string>;
}

export type ProposedPlan = RecordPayload<"planned_sessions">;

const MAX_RANGE_DAYS = 31;
const MAX_WEEKS = 12;
export const MAX_PROPOSALS = 7;
const NOTE_LENGTH = 300;

const day = z
  .string()
  .refine((text) => parseLocalDate(text) !== null)
  .transform((text) => text as LocalDate);

const rangeSchema = z.object({ from: day, to: day }).strict();
const weeksSchema = z.object({ weeks: z.number().int().min(1).max(MAX_WEEKS) }).strict();
const detailSchema = z.object({ id: z.string().min(1).max(64) }).strict();
const proposalSchema = z
  .object({
    sessions: z
      .array(
        z
          .object({
            date: day.describe("YYYY-MM-DD"),
            sport: z.string().min(1).max(80).describe("Nombre del deporte, de la lista de deportes"),
            title: z.string().min(1).max(120).describe("Qué toca, corto: «Rodaje suave», «5×1000 a 4:45»"),
            minutes: z.number().int().min(5).max(600).describe("Duración prevista en minutos"),
            distanceKm: z.number().positive().max(300).optional(),
            pace: z.string().max(8).optional().describe("Ritmo objetivo por km (por 100 m en natación), como 4:45"),
            notes: z.string().max(500).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(MAX_PROPOSALS),
  })
  .strict();

export const COACH_TOOLS: readonly ModelTool[] = [
  {
    name: "get_sessions",
    description: `Sesiones planificadas y entrenos hechos entre dos fechas (máximo ${MAX_RANGE_DAYS} días), con su estado.`,
    parameters: toolParameters(rangeSchema),
  },
  {
    name: "get_weekly_summary",
    description: "Resumen de las últimas semanas: entrenos, minutos, esfuerzo (minutos × esfuerzo 1–10), cumplimiento del plan y días fuera.",
    parameters: toolParameters(weeksSchema),
  },
  {
    name: "get_goal",
    description: "Los objetivos activos: fecha, marca, progreso del plan, estado e hitos.",
    parameters: toolParameters(z.object({}).strict()),
  },
  {
    name: "get_session_detail",
    description: "Detalle de un entreno hecho (id de get_sessions): series con sus parciales, ejercicios de fuerza y notas.",
    parameters: toolParameters(detailSchema),
  },
  {
    name: "propose_sessions",
    description: `Propone sesiones para que la persona las acepte. Solo desde hoy y hasta ${MAX_DAYS_AHEAD} días. El código rechaza las que pasen los límites de carga o quiten el día de descanso, y te dice por qué.`,
    parameters: toolParameters(proposalSchema),
  },
];

const round = (value: number, decimals = 1) => Number(value.toFixed(decimals));
const minutes = (seconds: number | null) => (seconds === null ? null : Math.round(seconds / 60));

function paceText(paceSPerKm: number | null, isWater: boolean): string | null {
  if (paceSPerKm === null) return null;
  return isWater ? `${formatPace(convertPace({ seconds: paceSPerKm, unit: "km" }, "100m"))}/100m` : `${formatPace({ seconds: paceSPerKm, unit: "km" })}/km`;
}

/** The tools answer only about the user, from what was loaded for them. */
export class CoachTools {
  /** Proposals that passed the limits in this question. */
  readonly proposals: ProposedPlan[] = [];
  private readonly sportById: ReadonlyMap<string, CatalogSport>;

  constructor(private readonly data: CoachData) {
    this.sportById = new Map(data.sports.map((sport) => [sport.id, sport]));
  }

  /** The answer for the model, as JSON. Wrong arguments are told back, never thrown. */
  run(name: string, rawArguments: string): unknown {
    let input: unknown;
    try {
      input = JSON.parse(rawArguments || "{}");
    } catch {
      return { error: "Los argumentos no son JSON." };
    }
    switch (name) {
      case "get_sessions":
        return this.withSchema(rangeSchema, input, (range) => this.sessions(range));
      case "get_weekly_summary":
        return this.withSchema(weeksSchema, input, ({ weeks }) => this.weeks(weeks));
      case "get_goal":
        return this.goals();
      case "get_session_detail":
        return this.withSchema(detailSchema, input, ({ id }) => this.detail(id));
      case "propose_sessions":
        return this.withSchema(proposalSchema, input, ({ sessions }) => this.propose(sessions));
      default:
        return { error: "No existe esa herramienta." };
    }
  }

  private withSchema<T>(schema: z.ZodType<T>, input: unknown, action: (value: T) => unknown): unknown {
    const parsed = schema.safeParse(input);
    return parsed.success ? action(parsed.data) : { error: "Argumentos no válidos.", issues: parsed.error.issues.slice(0, 3).map(({ path, message }) => `${path.join(".")}: ${message}`) };
  }

  private sportName = (id: string) => this.sportById.get(id)?.name ?? "Otro deporte";
  private isWater = (id: string) => this.sportById.get(id)?.family === "water";

  private sessions({ from, to }: { from: LocalDate; to: LocalDate }) {
    if (from > to || addDays(from, MAX_RANGE_DAYS - 1) < to) return { error: `El rango va de from a to, con ${MAX_RANGE_DAYS} días como mucho.` };
    if (from < this.data.from || to > this.data.to) return { error: `Solo puedo ver del ${this.data.from} al ${this.data.to}.` };
    return buildCalendarDays(this.data.calendar, { from, to }, this.data.today).flatMap(({ date, sessions, periods }) => [
      ...periods.map(({ kind }) => ({ date, away: kind })),
      ...sessions.map(({ id, planned, activities, sportId, status, isExcused }) => ({
        id: activities[0]?.id ?? id,
        date,
        sport: this.sportName(sportId),
        status,
        excused: isExcused || undefined,
        plan: planned && {
          title: cut(planned.title, 120),
          minutes: minutes(planned.targetDurationS),
          km: planned.targetDistanceM === null ? null : round(planned.targetDistanceM / 1000, 2),
          pace: paceText(planned.targetPaceSPerKm, this.isWater(sportId)),
          series: planned.blocks.length,
          whyNot: planned.outcomeReasonCategory,
        },
        done: activities.map((activity) => this.summaryOf(activity)),
      })),
    ]);
  }

  private summaryOf(activity: Activity) {
    const pace = calculatePace(activity.distanceM, activity.durationS, "km");
    return {
      title: cut(activity.title, 120),
      minutes: minutes(activity.durationS),
      km: activity.distanceM === null ? null : round(activity.distanceM / 1000, 2),
      pace: paceText(pace?.seconds ?? null, this.isWater(activity.sportId)),
      avgHr: activity.avgHr,
      effort: activity.rpe,
      feeling: activity.feeling,
      notes: cut(activity.notes, NOTE_LENGTH),
    };
  }

  private weeks(count: number) {
    const { calendar, today } = this.data;
    const thisWeek = startOfWeek(today);
    return Array.from({ length: count }, (_, index) => addDays(thisWeek, -7 * index))
      .filter((week) => week >= startOfWeek(this.data.from))
      .map((week) => {
        const end = addDays(week, 6);
        const done = calendar.activities.filter(({ localDate }) => localDate >= week && localDate <= end);
        const days = buildCalendarDays(calendar, { from: week, to: end < today ? end : today }, today);
        const planned = days.flatMap(({ sessions }) => sessions).filter(({ planned: plan }) => plan !== null);
        const count = (status: string) => planned.filter((session) => session.status === status && !session.isExcused).length;
        const bySport = Object.fromEntries(
          [...Map.groupBy(done, ({ sportId }) => this.sportName(sportId))].map(([name, list]) => [name, minutes(list.reduce((total, { durationS }) => total + (durationS ?? 0), 0))]),
        );
        return {
          week,
          workouts: done.length,
          minutes: minutes(done.reduce((total, { durationS }) => total + (durationS ?? 0), 0)),
          effort: Math.round(done.reduce((total, activity) => total + (calculateTrainingLoad(activity) ?? 0), 0)),
          withoutEffort: done.filter((activity) => calculateTrainingLoad(activity) === null).length,
          plan: { done: count("done"), partOrChanged: count("partial") + count("modified"), missed: count("missed"), pending: count("planned") },
          daysAway: days.filter(({ date }) => isExemptDay(date, { periods: calendar.periods, restRules: calendar.restDays })).length,
          bySport,
        };
      });
  }

  private goals() {
    const { calendar, today } = this.data;
    return sortGoals(calendar.goals)
      .filter(({ status }) => status === "active")
      .map((goal) => {
        const progress = goalProgress(goal, calendar, today);
        const { standing, reasons } = goalStanding(goal, progress, calendar, today);
        const pace = calculatePace(goal.distanceM, goal.targetTimeS, "km");
        return {
          name: cut(goal.name, 120),
          sport: this.sportName(goal.sportId),
          main: goal.priority === "main",
          date: goal.eventDate,
          km: goal.distanceM === null ? null : round(goal.distanceM / 1000, 2),
          targetTime: goal.targetTimeS === null ? null : formatDuration(goal.targetTimeS),
          targetPace: paceText(pace?.seconds ?? null, this.isWater(goal.sportId)),
          progress,
          standing,
          reasons,
          milestones: goal.milestones.map(({ description, dueDate, isAchieved }) => ({ description: cut(description, 200), dueDate, isAchieved })),
        };
      });
  }

  private detail(id: string) {
    const activity = this.data.calendar.activities.find((candidate) => candidate.id === id);
    if (!activity) return { error: "No hay ningún entreno hecho con ese id." };
    return {
      date: activity.localDate,
      sport: this.sportName(activity.sportId),
      ...this.summaryOf(activity),
      maxHr: activity.maxHr,
      climbM: activity.elevationGainM,
      series: activity.blocks.map(({ label, restS, reps }) => ({
        label: cut(label, 120),
        restS,
        reps: reps.map(({ distanceM, durationS, avgHr }) => ({ m: distanceM, s: durationS === null ? null : round(durationS), avgHr })),
      })),
      sets: activity.sets.map(({ exerciseId, reps, weightKg, rpe }) => ({ exercise: this.data.exerciseNames.get(exerciseId) ?? "Ejercicio", reps, kg: weightKg, rpe })),
    };
  }

  private propose(sessions: z.infer<typeof proposalSchema>["sessions"]) {
    const { calendar, today } = this.data;
    const findSport = (name: string) => this.data.sports.find((sport) => nameKey(sport.name) === nameKey(name));
    const read = sessions.map((session) => {
      const sport = findSport(session.sport);
      const isWater = sport?.family === "water";
      const pace = session.pace ? parsePace(session.pace, isWater ? "100m" : "km") : null;
      return {
        sport,
        plan: sport && {
          localDate: session.date,
          sportId: sport.id,
          title: session.title,
          blocks: [],
          targetDurationS: session.minutes * 60,
          targetDistanceM: session.distanceKm === undefined ? null : Math.round(session.distanceKm * 1000),
          targetPaceSPerKm: pace && convertPace(pace, "km").seconds,
          notes: session.notes || null,
          goalId: null,
          outcomeOverride: null,
          outcomeReason: null,
          outcomeReasonCategory: null,
        },
      };
    });
    const planned = calendar.sessions.map(({ localDate, targetDurationS }) => ({ localDate, durationS: targetDurationS }));
    const done = calendar.activities.map(({ localDate, durationS }) => ({ localDate, durationS }));
    const valid = read.flatMap(({ plan }) => (plan ? [plan] : []));
    const checks = checkProposal(
      valid.map(({ localDate, targetDurationS }) => ({ localDate, durationS: targetDurationS })),
      { planned: [...planned, ...this.proposals.map(({ localDate, targetDurationS }) => ({ localDate, durationS: targetDurationS }))], done, today },
    );
    const accepted = valid.filter((_, index) => checks[index]?.problem === null);
    this.proposals.push(...accepted.map((plan) => ({ ...plan, goalId: goalFor(calendar.goals, plan.sportId, plan.localDate)?.id ?? null })));
    let checked = 0;
    return {
      results: read.map(({ sport, plan }, index) => {
        if (!sport || !plan) return { index, saved: false, why: "Ese deporte no está en la lista." };
        const problem = checks[checked++]?.problem ?? null;
        return problem === null ? { index, saved: true } : { index, saved: false, why: LIMIT_TEXT[problem] };
      }),
      note: "Las guardadas aparecen como propuestas: la persona decide si las añade.",
    };
  }
}

const LIMIT_TEXT: Record<LimitBreak, string> = {
  past: "Es un día pasado.",
  too_far: `Está a más de ${MAX_DAYS_AHEAD} días.`,
  no_rest_day: "Esa semana se quedaría sin día de descanso.",
  too_much_load: "Esa semana subiría más de un 10 % los minutos de las últimas semanas.",
};
