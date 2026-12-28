import { createClient } from "@/lib/supabase/server";
import { formatTime, getMalaysiaDateTime, STORE_HOURS } from "@/lib/store-hours";
import TodayHoursEditor, { type HoursMode } from "./today-hours-editor";
import StorePauseControls from "./store-pause-controls";

function inputTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export default async function StoreControls({
  acceptingOrders,
}: {
  acceptingOrders: boolean;
}) {
  const { date, weekday } = getMalaysiaDateTime();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("store_day_overrides")
    .select("is_closed,opening_minute,closing_minute")
    .eq("operating_date", date)
    .maybeSingle();

  const mode: HoursMode = !data ? "normal" : data.is_closed ? "closed" : "custom";
  const opening = mode === "custom" ? data?.opening_minute : STORE_HOURS.opening;
  const closing = mode === "custom" ? data?.closing_minute : STORE_HOURS.closing;
  const valid =
    typeof opening === "number" && Number.isInteger(opening) &&
    typeof closing === "number" && Number.isInteger(closing) &&
    opening >= 0 && opening < closing && closing <= 1439;

  const label = mode === "closed" || (mode === "normal" && STORE_HOURS.closedDays.includes(weekday))
    ? "Closed today"
    : valid ? `${formatTime(opening)} – ${formatTime(closing)}` : "Unable to load hours";

  return (
    <div className="space-y-5">
      <StorePauseControls acceptingOrders={acceptingOrders} />
      {error || !valid ? (
        <p role="alert" className="rounded-2xl border border-border bg-card p-5 text-sm text-destructive">
          Unable to load today&apos;s operating hours. Refresh the dashboard.
        </p>
      ) : (
        <TodayHoursEditor
          key={date}
          date={date}
          weekday={weekday}
          savedMode={mode}
          openingTime={inputTime(opening)}
          closingTime={inputTime(closing)}
          savedLabel={label}
        />
      )}
    </div>
  );
}
