"use client";

import { useEffect, useState } from "react";
import { localDateInTimeZone, type LocalDate } from "@/domain/shared/local-date";

/** The day of the user. The server's is only for the first paint: a page opened without coverage can be days old. */
export function useToday(serverToday: LocalDate, timeZone: string): LocalDate {
  const [today, setToday] = useState(serverToday);
  useEffect(() => {
    const update = () => setToday(localDateInTimeZone(new Date(), timeZone));
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [timeZone]);
  return today;
}
