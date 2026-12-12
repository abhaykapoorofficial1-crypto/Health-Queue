import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, Clock, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/hq/Brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { localToday, rpc } from "@/lib/hq";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HealthQueue — Book your appointment & track your turn" },
      { name: "description", content: "Book online, get your token and see your live estimated waiting time from home." },
      { property: "og:title", content: "HealthQueue — Book & track your turn" },
      { property: "og:description", content: "Know your turn. Reach at the right time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [date, setDate] = useState(localToday());
  const [err, setErr] = useState<string | null>(null);

  const book = useMutation({
    mutationFn: () =>
      rpc<{ booking_code: string; tracking_secret: string }>("create_online_booking", {
        _name: name.trim(),
        _mobile: mobile.trim(),
        _date: date,
      }),
    onSuccess: (r) => {
      toast.success(`Booking confirmed: ${r.booking_code}`);
      navigate({ to: "/track/$code", params: { code: r.booking_code }, search: { k: r.tracking_secret, new: 1 } });
    },
    onError: (e: Error) => setErr(e.message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr("Please enter the patient's full name.");
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) return setErr("Please enter a valid 10-digit mobile number.");
    if (!date) return setErr("Please choose an appointment date.");
    if (!book.isPending) book.mutate();
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5">
        <Brand />
        <nav className="flex items-center gap-2">
          <Button variant="ghost" asChild><Link to="/track">Track booking</Link></Button>
          <Button variant="outline" asChild><Link to="/dashboard">Staff</Link></Button>
        </nav>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <section>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            <span className="size-2 rounded-full bg-accent" /> Live queue tracking
          </p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
            Know your turn.<br />
            <span className="bg-hero bg-clip-text text-transparent">Reach at the right time.</span>
          </h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">
            Book your visit from home, get a token instantly and watch your estimated waiting time update as the
            doctor sees patients.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Users, t: "One fair queue", d: "Online and walk-in patients, first come first served." },
              { icon: Clock, t: "Real estimates", d: "Based on the doctor's actual recent consultation times." },
              { icon: ShieldCheck, t: "Private", d: "You only ever see your own booking." },
            ].map(({ icon: I, t, d }) => (
              <li key={t} className="rounded-2xl border bg-card p-4 shadow-card">
                <I className="size-5 text-accent" />
                <p className="mt-2 font-semibold text-foreground">{t}</p>
                <p className="text-sm text-muted-foreground">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl"><CalendarDays className="size-6 text-primary" /> Book an appointment</CardTitle>
            <CardDescription>No medical details needed — just who you are and when you're coming.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="grid gap-4" noValidate>
              <div className="grid gap-1.5">
                <Label htmlFor="name">Patient full name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="e.g. Rahul Verma" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="mobile">Mobile number</Label>
                <Input id="mobile" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit mobile" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="date">Appointment date</Label>
                <Input id="date" type="date" value={date} min={localToday()} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>Doctor</Label>
                <div className="rounded-md border bg-muted px-3 py-2 text-sm text-foreground">General Physician (only doctor available)</div>
              </div>
              {err ? <p role="alert" className="text-sm font-medium text-destructive">{err}</p> : null}
              <Button type="submit" size="lg" disabled={book.isPending}>
                {book.isPending ? "Booking…" : "Book & get my token"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
