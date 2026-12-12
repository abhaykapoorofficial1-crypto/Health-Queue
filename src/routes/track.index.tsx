import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { Brand } from "@/components/hq/Brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/track/")({
  head: () => ({
    meta: [
      { title: "Track your booking — HealthQueue" },
      { name: "description", content: "Enter your Booking ID and mobile number to see your live queue status." },
      { property: "og:title", content: "Track your booking — HealthQueue" },
      { property: "og:description", content: "See your live queue position and estimated waiting time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackLookup,
});

function TrackLookup() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [mobile, setMobile] = useState("");
  return (
    <div className="min-h-screen px-4 py-6">
      <div className="mx-auto max-w-md">
        <Brand />
        <Card className="mt-8 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Search className="size-5 text-primary" /> Track your booking</CardTitle>
            <CardDescription>For your privacy, we ask for the mobile number used when booking.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!code.trim() || !mobile.trim()) return;
                navigate({ to: "/track/$code", params: { code: code.trim().toUpperCase() }, search: { k: mobile.trim() } });
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="code">Booking ID</Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="HQ-XXXXXX" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="m">Mobile number</Label>
                <Input id="m" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} />
              </div>
              <Button type="submit" disabled={!code.trim() || mobile.length !== 10}>View my status</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
