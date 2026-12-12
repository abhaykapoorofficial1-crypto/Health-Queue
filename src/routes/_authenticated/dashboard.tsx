import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Clock, LogOut, Play, RefreshCw, Search, Settings, SkipForward, Square, UserCheck, UserPlus, Undo2 } from "lucide-react";
import { Brand } from "@/components/hq/Brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatMinutes, formatTime, rpc, statusLabel, type Dashboard, type Entry, type ShiftInfo } from "@/lib/hq";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Reception dashboard — HealthQueue" },
      { name: "description", content: "Manage the hospital's common patient queue." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Reception dashboard — HealthQueue" },
      { property: "og:description", content: "Manage the hospital's common patient queue." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

const KEY = ["dashboard"];

function DashboardPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: KEY, queryFn: () => rpc<Dashboard>("staff_dashboard"), refetchInterval: 15_000, retry: false });
  const [walkin, setWalkin] = useState(false);
  const [settings, setSettings] = useState(false);

  const action = useMutation({
    mutationFn: (v: { fn: string; args: Record<string, unknown>; ok: string }) => rpc<unknown>(v.fn, v.args).then(() => v.ok),
    onSuccess: (msg) => { toast.success(msg); void qc.invalidateQueries({ queryKey: KEY }); },
    onError: (e: Error) => { toast.error(e.message); void qc.invalidateQueries({ queryKey: KEY }); },
  });
  const run = (fn: string, args: Record<string, unknown>, ok: string) => action.mutate({ fn, args, ok });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (q.isPending) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading dashboard…</div>;
  if (q.isError)
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <Card className="max-w-md shadow-card"><CardContent className="py-8 text-center">
          <p className="font-semibold text-foreground">Can't open the dashboard</p>
          <p className="mt-1 text-sm text-muted-foreground">{q.error.message}</p>
          <Button className="mt-4" variant="outline" onClick={signOut}>Sign out</Button>
        </CardContent></Card>
      </div>
    );

  const d = q.data;
  const tz = d.settings.timezone;
  const active = d.entries.find((e) => e.status === "in_consultation");
  const waiting = d.entries.filter((e) => e.status === "waiting");
  const stats = [
    { label: "Total today", value: d.entries.length },
    { label: "Waiting", value: waiting.length },
    { label: "Checked in (waiting)", value: waiting.filter((e) => e.check_in_status === "checked_in").length },
    { label: "In consultation", value: active ? 1 : 0 },
    { label: "Completed", value: d.entries.filter((e) => e.status === "completed").length },
    { label: "Skipped", value: d.entries.filter((e) => e.status === "skipped").length },
  ];

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Brand subtitle={`${d.settings.hospital_name} · ${d.settings.doctor_name}`} />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setWalkin(true)}><UserPlus className="size-4" /> Add walk-in</Button>
            <Button variant="outline" size="icon" aria-label="Settings" onClick={() => setSettings(true)}><Settings className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Sign out" onClick={signOut}><LogOut className="size-4" /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6">
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Card className="shadow-card">
            <CardContent className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Now with the doctor</p>
                {active ? (
                  <>
                    <p className="mt-1 text-2xl font-extrabold text-foreground">Token {active.queue_token} · {active.name}</p>
                    <p className="text-sm text-muted-foreground">Started {formatTime(active.consultation_start, tz)} · <Elapsed since={active.consultation_start} /></p>
                  </>
                ) : (
                  <p className="mt-1 text-2xl font-extrabold text-foreground">Doctor is free</p>
                )}
              </div>
              {active ? (
                <Button size="lg" disabled={action.isPending} onClick={() => run("staff_complete_consultation", { _entry: active.entry_id }, `Consultation for token ${active.queue_token} completed`)}>
                  <Square className="size-4" /> Complete consultation
                </Button>
              ) : null}
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardContent className="grid grid-cols-2 gap-4 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current shift</p>
                <p className="mt-1 text-xl font-bold text-foreground">{d.current_shift?.name ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Avg consultation</p>
                <p className="mt-1 text-xl font-bold text-foreground">{d.current_shift ? `${Number(d.current_shift.average).toFixed(1)} min` : "—"}</p>
                <p className="text-xs text-muted-foreground">{d.current_shift?.sample_count ? `Last ${d.current_shift.sample_count} consultations` : "No data yet — using default"}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border bg-card p-4 shadow-card">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-extrabold text-foreground">{s.value}</p>
            </div>
          ))}
        </div>

        <BookingSearch entries={d.entries} busy={action.isPending} run={run} />

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Common queue · {d.date}</CardTitle>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              Updated {new Date(q.dataUpdatedAt).toLocaleTimeString()}
              <Button variant="ghost" size="icon" aria-label="Refresh" onClick={() => q.refetch()}><RefreshCw className={`size-4 ${q.isFetching ? "animate-spin" : ""}`} /></Button>
            </span>
          </CardHeader>
          <CardContent>
            {d.entries.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">No patients in today's queue yet. Add a walk-in or wait for online bookings.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Token</TableHead><TableHead>Patient</TableHead><TableHead>Booking ID</TableHead>
                    <TableHead>Type</TableHead><TableHead>Queued at</TableHead><TableHead>Status</TableHead>
                    <TableHead>Est. wait</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.entries.map((e) => (
                    <QueueRow key={e.entry_id} e={e} tz={tz} doctorBusy={!!active} busy={action.isPending} run={run} />
                  ))}
                </TableBody>
              </Table>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Estimates are approximate: time left in the current consultation + patients ahead × current shift average.</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader><CardTitle>Consultation history</CardTitle></CardHeader>
          <CardContent>
            {d.history.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">No completed consultations yet.</p>
            ) : (
              <Table>
                <TableHeader><TableRow><TableHead>Token</TableHead><TableHead>Type</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead>Duration</TableHead><TableHead>Shift</TableHead></TableRow></TableHeader>
                <TableBody>
                  {d.history.map((h, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-semibold">{h.token}</TableCell>
                      <TableCell><TypeBadge t={h.registration_type} /></TableCell>
                      <TableCell>{formatTime(h.start, tz)}</TableCell>
                      <TableCell>{formatTime(h.end, tz)}</TableCell>
                      <TableCell>{Number(h.duration).toFixed(1)} min</TableCell>
                      <TableCell>{h.shift}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>

      <WalkinDialog open={walkin} onOpenChange={setWalkin} />
      <SettingsDialog open={settings} onOpenChange={setSettings} d={d} />
    </div>
  );
}

function Elapsed({ since }: { since: string | null }) {
  if (!since) return null;
  const m = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000));
  return <span>{m} min elapsed</span>;
}

function TypeBadge({ t }: { t: "online" | "walkin" }) {
  return t === "online" ? <Badge className="bg-primary/10 text-primary hover:bg-primary/10">Online</Badge> : <Badge className="bg-accent/15 text-accent hover:bg-accent/15">Walk-in</Badge>;
}

function StatusBadge({ e }: { e: Entry }) {
  const cls =
    e.status === "in_consultation" ? "bg-primary text-primary-foreground"
    : e.status === "completed" ? "bg-success/15 text-success"
    : e.status === "skipped" ? "bg-destructive/10 text-destructive"
    : e.check_in_status === "checked_in" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground";
  return <Badge className={`${cls} hover:${cls}`}>{statusLabel(e.status, e.check_in_status)}</Badge>;
}

type Run = (fn: string, args: Record<string, unknown>, ok: string) => void;

function RowActions({ e, doctorBusy, busy, run }: { e: Entry; doctorBusy: boolean; busy: boolean; run: Run }) {
  if (e.status === "waiting")
    return (
      <div className="flex flex-wrap justify-end gap-1.5">
        {e.check_in_status !== "checked_in" ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("staff_check_in", { _code: e.booking_code }, `${e.name} checked in`)}><UserCheck className="size-3.5" /> Check in</Button>
        ) : (
          <Button size="sm" disabled={busy || doctorBusy} title={doctorBusy ? "Doctor is with another patient" : undefined} onClick={() => run("staff_start_consultation", { _entry: e.entry_id }, `Consultation started for token ${e.queue_token}`)}><Play className="size-3.5" /> Start</Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("staff_skip", { _entry: e.entry_id }, `Token ${e.queue_token} skipped`)}><SkipForward className="size-3.5" /> Skip</Button>
      </div>
    );
  if (e.status === "in_consultation")
    return <div className="flex justify-end"><Button size="sm" disabled={busy} onClick={() => run("staff_complete_consultation", { _entry: e.entry_id }, `Consultation for token ${e.queue_token} completed`)}><Square className="size-3.5" /> Complete</Button></div>;
  if (e.status === "skipped")
    return <div className="flex justify-end"><Button size="sm" variant="outline" disabled={busy} onClick={() => run("staff_rejoin", { _code: e.booking_code }, `${e.name} rejoined at the end of the queue`)}><Undo2 className="size-3.5" /> Arrived late / Rejoin</Button></div>;
  return null;
}

function QueueRow({ e, tz, doctorBusy, busy, run }: { e: Entry; tz: string; doctorBusy: boolean; busy: boolean; run: Run }) {
  const faded = e.status === "completed" || e.status === "skipped";
  return (
    <TableRow className={faded ? "opacity-60" : undefined}>
      <TableCell className="text-lg font-extrabold">{e.queue_token}{e.is_rejoin ? <span className="block text-[10px] font-medium text-muted-foreground">rejoin · orig {e.original_token}</span> : null}</TableCell>
      <TableCell><span className="font-medium">{e.name}</span><span className="block text-xs text-muted-foreground">{e.mobile}</span></TableCell>
      <TableCell className="font-mono text-xs">{e.booking_code}</TableCell>
      <TableCell><TypeBadge t={e.registration_type} /></TableCell>
      <TableCell className="text-sm">{formatTime(e.queue_entry_timestamp, tz)}</TableCell>
      <TableCell><StatusBadge e={e} /></TableCell>
      <TableCell className="text-sm">{e.status === "waiting" ? <>{formatMinutes(e.eta_minutes)}<span className="block text-xs text-muted-foreground">{e.patients_ahead} ahead</span></> : "—"}</TableCell>
      <TableCell><RowActions e={e} doctorBusy={doctorBusy} busy={busy} run={run} /></TableCell>
    </TableRow>
  );
}

function BookingSearch({ entries, busy, run }: { entries: Entry[]; busy: boolean; run: Run }) {
  const [code, setCode] = useState("");
  const [searched, setSearched] = useState<string | null>(null);
  const norm = searched?.trim().toUpperCase() ?? "";
  const matches = entries.filter((e) => e.booking_code === norm);
  const latest = matches[matches.length - 1];
  return (
    <Card className="shadow-card">
      <CardContent className="grid gap-3 p-5">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(ev) => { ev.preventDefault(); setSearched(code); }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search Booking ID" className="pl-9" placeholder="Search Booking ID (e.g. HQ-AB12CD)" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <Button type="submit" variant="secondary">Find booking</Button>
        </form>
        {searched !== null ? (
          latest ? (
            <div className="grid gap-3 rounded-xl border bg-muted/40 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{latest.name} · Token {latest.queue_token} · <span className="font-mono text-sm">{latest.booking_code}</span></p>
                <div className="mt-1 flex flex-wrap gap-2"><TypeBadge t={latest.registration_type} /><StatusBadge e={latest} /></div>
              </div>
              <RowActions e={latest} doctorBusy={false} busy={busy} run={run} />
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 p-3 text-sm">
              <span className="text-muted-foreground">No booking {norm || ""} in today's queue.</span>
              {norm ? <Button size="sm" variant="outline" disabled={busy} onClick={() => run("staff_check_in", { _code: norm }, `${norm} checked in`)}>Try check-in anyway</Button> : null}
            </div>
          )
        ) : null}
      </CardContent>
    </Card>
  );
}

function WalkinDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => rpc<{ booking_code: string; token: number }>("staff_add_walkin", { _name: name.trim(), _mobile: mobile }),
    onSuccess: (r) => {
      toast.success(`Walk-in added: token ${r.token} (${r.booking_code})`);
      setName(""); setMobile(""); setErr(null); onOpenChange(false);
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add walk-in patient</DialogTitle></DialogHeader>
        <form id="walkin" className="grid gap-4" onSubmit={(e) => {
          e.preventDefault(); setErr(null);
          if (!name.trim()) return setErr("Please enter the patient's name.");
          if (!/^[6-9]\d{9}$/.test(mobile)) return setErr("Please enter a valid 10-digit mobile number.");
          if (!m.isPending) m.mutate();
        }}>
          <div className="grid gap-1.5"><Label htmlFor="wn">Patient name</Label><Input id="wn" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label htmlFor="wm">Mobile number</Label><Input id="wm" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
          {err ? <p role="alert" className="text-sm text-destructive">{err}</p> : null}
          <p className="text-xs text-muted-foreground">Walk-ins join the same queue and are checked in automatically.</p>
        </form>
        <DialogFooter><Button type="submit" form="walkin" disabled={m.isPending}>{m.isPending ? "Adding…" : "Add to queue"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SettingsDialog({ open, onOpenChange, d }: { open: boolean; onOpenChange: (o: boolean) => void; d: Dashboard }) {
  const qc = useQueryClient();
  const [hospital, setHospital] = useState(d.settings.hospital_name);
  const [doctor, setDoctor] = useState(d.settings.doctor_name);
  const save = useMutation({
    mutationFn: () => rpc("staff_update_settings", { _hospital: hospital, _doctor: doctor }),
    onSuccess: () => { toast.success("Settings saved"); void qc.invalidateQueries({ queryKey: KEY }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Hospital settings</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5"><Label htmlFor="hn">Hospital name</Label><Input id="hn" value={hospital} onChange={(e) => setHospital(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label htmlFor="dn">Doctor name</Label><Input id="dn" value={doctor} onChange={(e) => setDoctor(e.target.value)} /></div>
          <Button variant="secondary" disabled={save.isPending} onClick={() => save.mutate()}>Save names</Button>
        </div>
        <div className="mt-2 grid gap-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground"><Clock className="size-4" /> Shifts (times in {d.settings.timezone})</p>
          {d.shifts.map((s) => <ShiftEditor key={s.id} s={s} />)}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ShiftEditor({ s }: { s: ShiftInfo }) {
  const qc = useQueryClient();
  const [start, setStart] = useState(s.start_time.slice(0, 5));
  const [end, setEnd] = useState(s.end_time.slice(0, 5));
  const [fb, setFb] = useState(String(s.fallback_average_minutes));
  const m = useMutation({
    mutationFn: () => rpc("staff_update_shift", { _id: s.id, _start: start, _end: end, _fallback: Number(fb) }),
    onSuccess: () => { toast.success(`${s.name} shift saved`); void qc.invalidateQueries({ queryKey: KEY }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="rounded-xl border p-3">
      <p className="font-semibold text-foreground">{s.name} <span className="text-xs font-normal text-muted-foreground">· current average {Number(s.average).toFixed(1)} min ({s.sample_count ? `last ${s.sample_count}` : "default"})</span></p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <div className="grid gap-1"><Label className="text-xs">Start</Label><Input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div className="grid gap-1"><Label className="text-xs">End</Label><Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        <div className="grid gap-1"><Label className="text-xs">Default avg (min)</Label><Input type="number" min={1} max={240} value={fb} onChange={(e) => setFb(e.target.value)} /></div>
      </div>
      <Button size="sm" className="mt-2" variant="outline" disabled={m.isPending} onClick={() => m.mutate()}>Save {s.name}</Button>
    </div>
  );
}
