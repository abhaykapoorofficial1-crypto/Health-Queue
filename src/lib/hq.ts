import { supabase } from "@/integrations/supabase/client";

export type QueueStatus = "waiting" | "in_consultation" | "completed" | "skipped";
export type CheckIn = "not_checked_in" | "checked_in";

export type Tracking = {
  hospital_name: string;
  doctor_name: string;
  timezone: string;
  name: string;
  booking_code: string;
  tracking_secret: string;
  original_token: number;
  current_token: number;
  is_rejoin: boolean;
  appointment_date: string;
  registration_type: "online" | "walkin";
  check_in_status: CheckIn;
  check_in_timestamp: string | null;
  status: QueueStatus;
  patients_ahead: number | null;
  eta_minutes: number | null;
  server_time: string;
};

export type Entry = {
  entry_id: string;
  queue_token: number;
  original_token: number;
  is_rejoin: boolean;
  name: string;
  mobile: string;
  booking_code: string;
  registration_type: "online" | "walkin";
  booking_timestamp: string;
  queue_entry_timestamp: string;
  check_in_status: CheckIn;
  status: QueueStatus;
  skipped_at: string | null;
  rejoined_at: string | null;
  patients_ahead: number | null;
  eta_minutes: number | null;
  consultation_start: string | null;
};

export type ShiftInfo = {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  fallback_average_minutes: number;
  average: number;
  sample_count: number;
};

export type Dashboard = {
  date: string;
  server_time: string;
  settings: { hospital_name: string; doctor_name: string; timezone: string };
  current_shift: { id: string; name: string; average: number; sample_count: number } | null;
  shifts: ShiftInfo[];
  entries: Entry[];
  history: {
    token: number;
    registration_type: "online" | "walkin";
    start: string;
    end: string;
    duration: number;
    shift: string;
  }[];
};

/** Calls a database function and turns its error into a readable message. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // Function names are checked by the database; the generated types don't cover dynamic names.
  const { data, error } = await (supabase.rpc as unknown as (
    f: string,
    a: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export function statusLabel(status: QueueStatus, checkIn: CheckIn): string {
  if (status === "in_consultation") return "In Consultation";
  if (status === "completed") return "Completed";
  if (status === "skipped") return "Skipped – Not Arrived";
  return checkIn === "checked_in" ? "Waiting · Checked In" : "Waiting · Not Checked In";
}

export function formatTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(
    new Date(iso),
  );
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1),
  );
}

export function formatMinutes(min: number | null | undefined): string {
  if (min == null) return "—";
  if (min < 1) return "Any moment";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `~${h} h ${m} min` : `~${m} min`;
}

export function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
