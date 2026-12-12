import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { CheckCircle2, Clock, Copy, Hourglass, RefreshCw, Stethoscope, UserX, Users } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/hq/Brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, formatMinutes, formatTime, rpc, type Tracking } from "@/lib/hq";

const search = z.object({ k: z.string().default("").catch(""), new: z.number().optional().catch(undefined) });

export const Route = createFileRoute("/track/$code")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Your queue status — HealthQueue" },
      { name: "description", content: "Your live token, patients ahead and estimated waiting time." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Your queue status — HealthQueue" },
      { property: "og:description", content: "Know your turn. Reach at the right time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

function TrackPage() {
  const { code } = Route.useParams();
  const { k, new: isNew } = Route.useSearch();
  const q = useQuery({
    queryKey: ["tracking", code, k],
    queryFn: () => rpc<Tracking>("get_tracking", { _code: code, _key: k }),
    refetchInterval: 30_000,
    retry: false,
  });

  return (
    <div className="min-h-screen px-4 py-6">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Brand subtitle={q.data ? `${q.data.hospital_name}` : undefined} />
          <Button variant="ghost" size="sm" asChild><Link to="/">Book</Link></Button>
        </div>

        {q.isPending ? (
          <Card className="mt-6 shadow-card"><CardContent className="py-16 text-center text-muted-foreground">Loading your booking…</CardContent></Card>
        ) : q.isError ? (
          <Card className="mt-6 shadow-card">
            <CardContent className="py-10 text-center">
              <p className="font-semibold text-foreground">Booking not found</p>
              <p className="mt-1 text-sm text-muted-foreground">{q.error.message}</p>
              <Button className="mt-4" asChild><Link to="/track">Try again</Link></Button>
            </CardContent>
          </Card>
        ) : (
          <TrackView t={q.data} isNew={isNew === 1} updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} refreshing={q.isFetching} />
        )}
      </div>
    </div>
  );
}

function TrackView({ t, isNew, updatedAt, onRefresh, refreshing }: { t: Tracking; isNew: boolean; updatedAt: number; onRefresh: () => void; refreshing: boolean }) {
  const provisional = t.check_in_status !== "checked_in";
  const link = typeof window !== "undefined" ? `${window.location.origin}/track/${t.booking_code}?k=${t.tracking_secret}` : "";
  return (
    <div className="mt-6 grid gap-4">
      {isNew ? (
        <div className="rounded-2xl border border-success/30 bg-success/10 p-4 text-sm text-foreground">
          <p className="font-semibold">Your appointment is booked.</p>
          <p className="text-muted-foreground">Save your Booking ID <b className="text-foreground">{t.booking_code}</b> or the tracking link below. Show it at reception when you arrive.</p>
        </div>
      ) : null}

      <Card className="overflow-hidden shadow-card">
        <div className="bg-hero p-6 text-primary-foreground">
          <p className="text-sm opacity-90">Hello, {t.name}</p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider opacity-80">Your token</p>
              <p className="text-6xl font-extrabold leading-none">{t.current_token}</p>
              {t.is_rejoin ? <p className="mt-1 text-xs opacity-90">Rejoin token · original token {t.original_token}</p> : null}
            </div>
            <div className="text-right text-sm">
              <p className="opacity-80">Booking ID</p>
              <p className="font-mono text-base font-bold">{t.booking_code}</p>
            </div>
          </div>
        </div>
        <CardContent className="grid gap-5 p-6">
          <StatusBlock t={t} provisional={provisional} />
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info label="Doctor" value={t.doctor_name} />
            <Info label="Appointment date" value={formatDate(t.appointment_date)} />
            <Info label="Registration" value={t.registration_type === "online" ? "Online" : "Walk-in"} />
            <Info label="Check-in" value={t.check_in_status === "checked_in" ? `Checked in ${formatTime(t.check_in_timestamp, t.timezone)}` : "Not checked in"} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
            <span>Last updated {new Date(updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })} · refreshes every 30 s</span>
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}><RefreshCw className="size-3.5" /> Refresh</Button>
          </div>
        </CardContent>
      </Card>

      {link ? (
        <Button variant="secondary" onClick={() => { void navigator.clipboard.writeText(link); toast.success("Tracking link copied"); }}>
          <Copy className="size-4" /> Copy my private tracking link
        </Button>
      ) : null}
    </div>
  );
}

function StatusBlock({ t, provisional }: { t: Tracking; provisional: boolean }) {
  if (t.status === "in_consultation")
    return <Banner icon={<Stethoscope className="size-6" />} title="In Consultation" text="Your consultation is in progress." tone="primary" />;
  if (t.status === "completed")
    return <Banner icon={<CheckCircle2 className="size-6" />} title="Completed" text="Your consultation is complete. Thank you for visiting!" tone="success" />;
  if (t.status === "skipped")
    return <Banner icon={<UserX className="size-6" />} title="Skipped – Not Arrived" text="Your turn came while you weren't checked in at the hospital. Please contact reception to rejoin the queue — you'll be added at the end of the current queue." tone="warning" />;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">Waiting</Badge>
        <Badge className={t.check_in_status === "checked_in" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}>
          {t.check_in_status === "checked_in" ? "Checked In" : "Not Checked In"}
        </Badge>
        {provisional ? <Badge variant="outline">Provisional estimate</Badge> : null}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-secondary p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Hourglass className="size-3.5" /> Estimated wait</p>
          <p className="mt-1 text-3xl font-extrabold text-foreground">{formatMinutes(t.eta_minutes)}</p>
        </div>
        <div className="rounded-2xl bg-secondary p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Users className="size-3.5" /> Patients ahead</p>
          <p className="mt-1 text-3xl font-extrabold text-foreground">{t.patients_ahead ?? "—"}</p>
        </div>
      </div>
      <p className="mt-3 flex gap-1.5 text-xs text-muted-foreground">
        <Clock className="mt-0.5 size-3.5 shrink-0" />
        Approximate, based on the doctor's recent consultation times. {provisional ? "This estimate is provisional until reception confirms your arrival." : ""}
      </p>
    </div>
  );
}

function Banner({ icon, title, text, tone }: { icon: React.ReactNode; title: string; text: string; tone: "primary" | "success" | "warning" }) {
  const cls = tone === "success" ? "bg-success/10 text-success" : tone === "warning" ? "bg-warning/15 text-warning-foreground" : "bg-primary/10 text-primary";
  return (
    <div className={`flex gap-3 rounded-2xl p-4 ${cls}`}>
      <span className="shrink-0">{icon}</span>
      <div><p className="font-bold">{title}</p><p className="text-sm text-foreground">{text}</p></div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate font-medium text-foreground">{value}</p>
    </div>
  );
}
