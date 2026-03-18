import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CircleCheckBig, Clock3, Loader2, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface IncidentStatus {
  ticket_number: string;
  category: string;
  severity: string;
  status: string;
  created_at: string;
  updated_at: string;
}

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  verified: "Verified",
  assigned: "Assigned",
  in_progress: "Responded",
  resolved: "Done",
  closed: "Closed",
  rejected: "Rejected",
};

const STATUS_DESCRIPTIONS: Record<string, string> = {
  submitted: "Your report was received and is waiting for review.",
  under_review: "Your report is being reviewed by staff.",
  verified: "Your report has been verified.",
  assigned: "A response team has been assigned.",
  in_progress: "Response is ongoing.",
  resolved: "The incident has been marked as done.",
  closed: "The report has been closed.",
  rejected: "The report was rejected after review.",
};

export default function FreeStatusPage() {
  const [ticket, setTicket] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IncidentStatus | null>(null);
  const [error, setError] = useState("");

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);

    if (!ticket.trim()) {
      setError("Please enter a ticket number.");
      return;
    }

    setLoading(true);
    const { data, error: err } = await supabase
      .from("incidents")
      .select("ticket_number, category, severity, status, created_at, updated_at")
      .eq("ticket_number", ticket.trim().toUpperCase())
      .maybeSingle();

    if (err || !data) {
      setError(`Ticket "${ticket.trim()}" not found. Check the number and try again.`);
    } else {
      setResult(data as IncidentStatus);
    }

    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#dbeafe_0%,_#ffffff_45%)] px-4 py-6 sm:py-10">
      {loading && (
        <FullScreenLoader
          title="Checking status"
          subtitle="Please wait while we find your report..."
        />
      )}
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="rounded-2xl border border-sky-200/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" asChild>
                  <Link to="/">
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Check report status</h1>
              </div>
              <p className="pl-12 text-sm text-muted-foreground">Free Mode tracker (zero-rated)</p>
            </div>
            <Badge className="bg-sky-600 text-white hover:bg-sky-600">Free Status</Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 pl-12">
            <Button size="sm" variant="secondary" asChild><Link to="/">Home</Link></Button>
            <Button size="sm" variant="secondary" asChild><Link to="/free/report">Submit Report</Link></Button>
            <Button size="sm" variant="secondary" asChild><Link to="/free/help">Help & Hotlines</Link></Button>
          </div>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Track your ticket</CardTitle>
            <CardDescription>Enter your ticket number (example: BRG-2024-00001).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCheck} className="space-y-4">
              <div className="space-y-2">
                <Label>Ticket number</Label>
                <Input
                  value={ticket}
                  onChange={(e) => setTicket(e.target.value.toUpperCase())}
                  placeholder="BRG-2024-00001"
                  maxLength={20}
                  required
                  className="font-mono tracking-wide"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                <Search className="mr-2 h-4 w-4" />
                {loading ? "Checking..." : "Check status"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {error && (
          <Card className="border-destructive/40 bg-destructive/10">
            <CardContent className="py-3 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        {result && (
          <Card className="overflow-hidden border-slate-300 shadow-sm">
            <div className="bg-slate-900 px-5 py-3 text-white">
              <div className="text-xs uppercase tracking-wide text-slate-300">Ticket</div>
              <div className="font-mono text-lg font-semibold">{result.ticket_number}</div>
            </div>
            <CardContent className="space-y-4 p-5">
              <div className="rounded-md border border-sky-200 bg-sky-50 p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-sky-700">Current status</div>
                <div className="mt-1">
                  <StatusBadge status={result.status} />
                </div>
                <p className="mt-2 text-xs text-sky-800">
                  {STATUS_DESCRIPTIONS[result.status] || "Status update available."}
                </p>
              </div>
              <StatusRow
                label="Status"
                value={<StatusBadge status={result.status} />}
              />
              <StatusRow label="Category" value={result.category.toUpperCase()} />
              <StatusRow label="Severity" value={result.severity.toUpperCase()} />
              <StatusRow
                label="Reported"
                value={new Date(result.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
              />
              <StatusRow
                label="Last updated"
                value={new Date(result.updated_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
              />
            </CardContent>
          </Card>
        )}

        <Card className="bg-slate-50">
          <CardContent className="py-4 text-sm text-slate-700">
            <p className="inline-flex items-center gap-2">
              <CircleCheckBig className="h-4 w-4 text-slate-500" /> SMS shortcut:
              <code className="rounded bg-white px-2 py-0.5 font-mono text-xs text-slate-900">
                STATUS {ticket || "BRG-2024-00001"}
              </code>
            </p>
            <p className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500">
              <Clock3 className="h-3.5 w-3.5" /> Works on low bandwidth (2G/text-only).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function FullScreenLoader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-sm rounded-xl border bg-card p-6 text-center shadow-lg">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
        <h3 className="mt-4 text-lg font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[140px_1fr] sm:gap-3">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    submitted: "bg-sky-100 text-sky-800 border-sky-300",
    under_review: "bg-amber-100 text-amber-800 border-amber-300",
    verified: "bg-emerald-100 text-emerald-800 border-emerald-300",
    assigned: "bg-indigo-100 text-indigo-800 border-indigo-300",
    in_progress: "bg-orange-100 text-orange-800 border-orange-300",
    resolved: "bg-emerald-100 text-emerald-800 border-emerald-300",
    closed: "bg-slate-200 text-slate-700 border-slate-300",
    rejected: "bg-red-100 text-red-800 border-red-300",
  };

  return (
    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${styles[status] || "bg-slate-100 text-slate-700 border-slate-300"}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}
