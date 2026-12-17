"use client";

import { useState, type ChangeEvent } from "react";
import type { Activity } from "@/domain/activities/activity";
import { isSameWorkout, toActivity } from "@/domain/activities/imported-workout";
import { formatDuration } from "@/domain/metrics/duration";
import { Button } from "@/ui/Button";
import { FileButton } from "@/ui/FileButton";
import type { ActivityBase } from "./activity-draft";
import { formatDistance, formatShortDay } from "../_training/format";
import type { SportBook } from "../_training/sports";

interface FileImportProps {
  timeZone: string;
  sports: SportBook;
  /** To notice that the workout is already there. */
  activities: readonly Activity[];
  onRead: (activity: ActivityBase) => void;
}

/** Its own piece of code, so the calendar does not wait for it. */
export const loadFileReader = () => import("@/infrastructure/activity-files/read-activity-file");

/** Reads a watch file on the device itself, also without coverage. */
export function FileImport({ timeZone, sports, activities, onRead }: FileImportProps) {
  const [message, setMessage] = useState("");
  const [found, setFound] = useState<readonly ActivityBase[]>([]);

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // So that choosing the same file again is noticed.
    event.target.value = "";
    if (!file) return;
    setFound([]);
    setMessage("");
    try {
      const { readActivityFile } = await loadFileReader();
      const workouts = await readActivityFile(file.name, file);
      const read = workouts.flatMap((workout) => toActivity(workout, { timezone: timeZone, sports: sports.all }) ?? []);
      const isNew = (activity: ActivityBase) => !activities.some((known) => isSameWorkout(known, activity));
      const fresh = read.filter(isNew);
      const [first] = fresh;
      if (!first) setMessage("Ese entreno ya está en tu calendario.");
      else if (fresh.length === 1) onRead(first);
      else setFound(fresh);
    } catch {
      setMessage("No hemos podido leer ese archivo. Tiene que ser un .fit, .gpx o .tcx de hasta 10 MB.");
    }
  }

  return (
    <div className="flex flex-col gap-sm">
      <FileButton label="Subir archivo del reloj" accept=".fit,.gpx,.tcx,.gz" onChange={(event) => void read(event)} />
      <p role="alert" className="text-danger empty:hidden">
        {message}
      </p>
      {found.length > 0 ? (
        <div role="group" aria-label="Entrenos del archivo" className="flex flex-col gap-sm">
          <p className="text-body-sm text-text-muted">Hay varios entrenos en el archivo. ¿Cuál guardas primero?</p>
          {found.map((activity) => {
            const { name, family } = sports.get(activity.sportId);
            const parts = [
              activity.sportId ? name : "Sin deporte",
              activity.distanceM === null ? null : formatDistance(activity.distanceM, family),
              activity.durationS === null ? null : formatDuration(activity.durationS),
              formatShortDay(activity.localDate),
            ];
            return (
              <Button key={activity.externalId} variant="secondary" onClick={() => onRead(activity)}>
                {parts.filter(Boolean).join(" · ")}
              </Button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
