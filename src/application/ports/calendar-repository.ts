import type { CalendarData } from "@/domain/calendar/calendar";
import type { DateRange } from "@/domain/calendar/calendar-range";

/** Reads the calendar of one person, without what they removed. */
export interface CalendarRepository {
  load(range: DateRange): Promise<CalendarData>;
}
