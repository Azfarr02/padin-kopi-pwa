"use client";

import { useActionState, useState } from "react";
import { CalendarDays, LoaderCircle } from "lucide-react";
import { updateTodayStoreHours } from "@/app/admin/store-hours-actions";

export type HoursMode = "normal" | "custom" | "closed";

type Props = {
  date: string;
  weekday: string;
  savedMode: HoursMode;
  openingTime: string;
  closingTime: string;
  savedLabel: string;
};

const options: { value: HoursMode; label: string; detail: string }[] = [
  { value: "normal", label: "Follow regular hours", detail: "11:30 AM – 5:30 PM, except Fridays." },
  { value: "custom", label: "Change today's hours", detail: "Open on Friday, open earlier or extend today's hours." },
  { value: "closed", label: "Close for today", detail: "Use for an unexpected closure." },
];

export default function TodayHoursEditor({
  date, weekday, savedMode, openingTime, closingTime, savedLabel,
}: Props) {
  const [mode, setMode] = useState<HoursMode>(savedMode);
  const [opening, setOpening] = useState(openingTime);
  const [closing, setClosing] = useState(closingTime);
  const [state, formAction, pending] = useActionState(updateTodayStoreHours, {
    error: "", success: "",
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <CalendarDays className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <h2 className="font-serif text-2xl font-semibold">Today&apos;s operating hours</h2>
      </div>

      <p className="mt-2 text-sm text-muted-foreground">
        {weekday}, {date} · Malaysia time
      </p>
      <div className="mt-4 rounded-xl bg-muted p-4">
        <p className="text-sm text-muted-foreground">Saved schedule for today</p>
        <p className="mt-1 font-semibold">{savedLabel}</p>
      </div>

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="operatingDate" value={date} />

        <fieldset disabled={pending} className="min-w-0 space-y-2">
          <legend className="sr-only">Choose today&apos;s schedule</legend>
          {options.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${mode === option.value ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <input
                type="radio"
                name="mode"
                value={option.value}
                checked={mode === option.value}
                onChange={() => setMode(option.value)}
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{option.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {mode === "custom" && (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-sm font-medium">
              Opening time
              <input
                type="time" name="openingTime" value={opening}
                onChange={(event) => setOpening(event.target.value)}
                min="00:00" max="23:58" step={60} required disabled={pending}
                className="mt-2 block min-h-12 w-full min-w-0 rounded-lg border border-input bg-background px-3"
              />
            </label>
            <label className="min-w-0 text-sm font-medium">
              Closing time
              <input
                type="time" name="closingTime" value={closing}
                onChange={(event) => setClosing(event.target.value)}
                min="00:01" max="23:59" step={60} required disabled={pending}
                className="mt-2 block min-h-12 w-full min-w-0 rounded-lg border border-input bg-background px-3"
              />
            </label>
          </div>
        )}

        <button
          type="submit" disabled={pending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 motion-safe:active:scale-[0.97]"
        >
          {pending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          {pending ? "Saving..." : "Save today's hours"}
        </button>
      </form>

      <p className="mt-3 text-xs text-muted-foreground">
        Today&apos;s override expires at midnight. Tomorrow follows the regular schedule.
      </p>
      {state.error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{state.error}</p>}
      {state.success && <p role="status" className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-800">{state.success}</p>}
    </section>
  );
}
