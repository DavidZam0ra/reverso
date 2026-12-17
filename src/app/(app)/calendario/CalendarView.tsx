"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { keepCalendarPage } from "@/client/offline/keep-calendar";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import { buildCalendarDays, summarizeDays } from "@/domain/calendar/calendar-days";
import { addMonths, contains, startOfMonth, weekOf, weeksOfMonth } from "@/domain/calendar/calendar-range";
import { addDays, type LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Page } from "@/ui/Page";
import { SegmentedControl } from "@/ui/SegmentedControl";
import { UndoBar } from "@/ui/UndoBar";
import { CalendarLegend } from "./CalendarLegend";
import { CalendarSheet, type Sheet } from "./CalendarSheet";
import type { Commit } from "./calendar-commits";
import { CaptureBar } from "./CaptureBar";
import { DayCell } from "./DayCell";
import { DayDetail } from "./DayDetail";
import { loadFileReader } from "./FileImport";
import { formatMonth, formatShortDay, WEEKDAYS } from "../_training/format";
import { SportBook, type SportOption } from "../_training/sports";
import { SummaryLine } from "./SummaryLine";
import { useCalendar } from "./useCalendar";
import { useToday } from "./useToday";

type View = "month" | "week";

const DAYS_PER_WEEK = 7;
const rangeOf = (view: View, day: LocalDate) => (view === "month" ? weeksOfMonth(day) : weekOf(day));
const isSameMonth = (a: LocalDate, b: LocalDate) => startOfMonth(a) === startOfMonth(b);

interface CalendarViewProps {
  source: Parameters<typeof useCalendar>[0];
  serverToday: LocalDate;
  timeZone: string;
  initialDay: LocalDate;
  initialView: View;
  sports: readonly SportOption[];
  exercises: readonly StrengthExercise[];
  email: string;
  /** Without it there is no one to read the notes, so the bar is not shown. */
  hasAssistant: boolean;
}

export function CalendarView(props: CalendarViewProps) {
  const { source, serverToday, timeZone, initialDay, initialView, sports, exercises, email, hasAssistant } = props;
  const router = useRouter();
  const { range, data, message, save } = useCalendar(source);
  const today = useToday(serverToday, timeZone);
  const [view, setView] = useState<View>(initialView);
  const [selected, setSelected] = useState(initialDay);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [undo, setUndo] = useState<Commit["undo"]>();
  const [notice, setNotice] = useState("");
  const book = new SportBook(sports, data.customSports);

  const { accountId } = source;
  useEffect(() => {
    keepCalendarPage(accountId);
    // Asked for now, it is already on the device when a file is opened without coverage.
    void loadFileReader().catch(() => undefined);
  }, [accountId]);

  const isMonth = view === "month";
  const visible = rangeOf(view, selected);
  const days = buildCalendarDays(data, visible, today);
  const summary = summarizeDays(isMonth ? days.filter(({ date }) => isSameMonth(date, selected)) : days);
  const selectedDay = days.find(({ date }) => date === selected);
  const title = isMonth ? formatMonth(selected, today) : `${formatShortDay(visible.from)} – ${formatShortDay(visible.to)}`;

  function goTo(day: LocalDate, nextView: View = view) {
    setNotice("");
    if (contains(range, rangeOf(nextView, day))) {
      setSelected(day);
      setView(nextView);
    } else if (navigator.onLine) {
      router.push(`/calendario?dia=${day}${nextView === "week" ? "&vista=semana" : ""}`);
    } else {
      setNotice("Sin cobertura solo puedes ver los meses cercanos a hoy.");
    }
  }

  function step(direction: -1 | 1) {
    if (!isMonth) return goTo(addDays(selected, direction * DAYS_PER_WEEK));
    const month = addMonths(selected, direction);
    goTo(isSameMonth(month, today) ? today : month);
  }

  function commit({ edits, undo: nextUndo, day }: Commit) {
    setSheet(null);
    setUndo(nextUndo);
    const saved = save(edits);
    if (!day) return;
    if (contains(range, rangeOf(view, day))) goTo(day);
    // Other months come from the server, which has to have the change first.
    else void saved.then(() => goTo(day));
  }

  return (
    <Page eyebrow={isMonth ? "Tu mes" : "Tu semana"} title={title} width="app" action={<ProfileLink email={email} />}>
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <SegmentedControl
          label="Vista"
          value={view}
          onChange={(next) => goTo(selected, next)}
          options={[
            { value: "month", label: "Mes" },
            { value: "week", label: "Semana" },
          ]}
        />
        <div className="flex gap-xs">
          <Button variant="secondary" aria-label={isMonth ? "Mes anterior" : "Semana anterior"} onClick={() => step(-1)}>
            <Icon name="chevron-left" className="size-5" />
          </Button>
          <Button variant="secondary" onClick={() => goTo(today)}>
            Hoy
          </Button>
          <Button variant="secondary" aria-label={isMonth ? "Mes siguiente" : "Semana siguiente"} onClick={() => step(1)}>
            <Icon name="chevron-right" className="size-5" />
          </Button>
        </div>
      </div>
      <SummaryLine summary={summary} />
      <p role="alert" className="text-danger empty:hidden">
        {message || notice}
      </p>
      <div className="flex flex-col gap-lg lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex flex-col gap-sm">
          <div aria-hidden="true" className="grid grid-cols-7 gap-[3px] text-center text-label-sm text-text-muted">
            {WEEKDAYS.map((weekday) => (
              <span key={weekday}>{weekday}</span>
            ))}
          </div>
          <div role="group" aria-label={`Días de ${title}`} className="grid grid-cols-7 gap-[3px]">
            {days.map((day) => (
              <DayCell
                key={day.date}
                day={day}
                sports={book}
                isToday={day.date === today}
                isSelected={day.date === selected}
                isOutside={isMonth && !isSameMonth(day.date, selected)}
                onSelect={() => goTo(day.date)}
              />
            ))}
          </div>
          <CalendarLegend />
        </div>
        {selectedDay ? (
          <DayDetail
            day={selectedDay}
            today={today}
            sports={book}
            onOpenSession={({ id }) => setSheet({ kind: "session", id })}
            onOpenPeriod={({ id }) => setSheet({ kind: "period", id })}
            onOpenRest={({ id }) => setSheet({ kind: "rest", id })}
            onRecord={() => setSheet({ kind: "activity", id: null, planId: null })}
            onPlan={() => setSheet({ kind: "session-form", id: null })}
            onAddPeriod={() => setSheet({ kind: "period", id: null })}
            onAddRest={() => setSheet({ kind: "rest", id: null })}
          />
        ) : null}
      </div>
      {hasAssistant ? (
        <CaptureBar
          accountId={accountId}
          onWrite={() => setSheet({ kind: "capture", id: null, isRecording: false })}
          onSpeak={() => setSheet({ kind: "capture", id: null, isRecording: true })}
        />
      ) : null}
      <UndoBar message={undo?.message ?? ""} onUndo={() => undo && commit({ edits: undo.edits })} onClose={() => setUndo(undefined)} />
      <CalendarSheet
        sheet={sheet}
        accountId={accountId}
        data={data}
        today={today}
        timeZone={timeZone}
        exercises={[...exercises, ...data.customExercises].sort((a, b) => a.name.localeCompare(b.name, "es"))}
        sessions={days.flatMap(({ sessions }) => sessions)}
        day={selected}
        sports={book}
        onChange={setSheet}
        onCommit={commit}
      />
    </Page>
  );
}
