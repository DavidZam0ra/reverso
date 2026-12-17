"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { keepCalendarPage } from "@/client/offline/keep-calendar";
import { buildCalendarDays, summarizeDays } from "@/domain/calendar/calendar-days";
import { addMonths, contains, startOfMonth, weekOf, weeksOfMonth } from "@/domain/calendar/calendar-range";
import { addDays, type LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Page } from "@/ui/Page";
import { SegmentedControl } from "@/ui/SegmentedControl";
import { UndoBar } from "@/ui/UndoBar";
import { CalendarLegend } from "./CalendarLegend";
import { CalendarSheet, type Commit, type Sheet } from "./CalendarSheet";
import { DayCell } from "./DayCell";
import { DayDetail } from "./DayDetail";
import { formatMonth, formatShortDay, WEEKDAYS } from "./format";
import { SportBook, type SportOption } from "./sports";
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
  email: string;
}

export function CalendarView({ source, serverToday, timeZone, initialDay, initialView, sports, email }: CalendarViewProps) {
  const router = useRouter();
  const { range, data, message, save } = useCalendar(source);
  const today = useToday(serverToday, timeZone);
  const [view, setView] = useState<View>(initialView);
  const [selected, setSelected] = useState(initialDay);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [undo, setUndo] = useState<Commit["undo"]>();
  const [notice, setNotice] = useState("");
  const book = new SportBook(sports);

  const { accountId } = source;
  useEffect(() => keepCalendarPage(accountId), [accountId]);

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

  function commit({ edit, undo: nextUndo, day }: Commit) {
    setSheet(null);
    setUndo(nextUndo);
    void save(edit);
    if (day) goTo(day);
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
            onPlan={() => setSheet({ kind: "session-form", id: null })}
            onAddPeriod={() => setSheet({ kind: "period", id: null })}
            onAddRest={() => setSheet({ kind: "rest", id: null })}
          />
        ) : null}
      </div>
      <UndoBar message={undo?.message ?? ""} onUndo={() => undo && commit({ edit: undo.edit })} onClose={() => setUndo(undefined)} />
      <CalendarSheet
        sheet={sheet}
        data={data}
        sessions={days.flatMap(({ sessions }) => sessions)}
        day={selected}
        sports={book}
        onChange={setSheet}
        onCommit={commit}
      />
    </Page>
  );
}
