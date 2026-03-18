import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Send,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { enqueue, syncQueue, getPendingCount } from "@/lib/offlineQueue";
import { OfflineBanner } from "@/components/free/OfflineBanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface Barangay {
  id: string;
  name: string;
}

interface Zone {
  id: string;
  name: string;
  barangay_id: string;
}

const CATEGORIES = [
  { value: "flood", label: "Flood" },
  { value: "fire", label: "Fire" },
  { value: "medical", label: "Medical" },
  { value: "crime", label: "Crime" },
  { value: "infrastructure", label: "Infrastructure" },
  { value: "environmental", label: "Environmental" },
  { value: "utility", label: "Utility" },
  { value: "other", label: "Other" },
];

const SEVERITIES = [
  { value: "low", label: "Low - Minor issue" },
  { value: "medium", label: "Medium - Needs attention" },
  { value: "high", label: "High - Urgent" },
  { value: "critical", label: "Critical - Life-threatening" },
];

const initialForm = {
  category: "",
  severity: "medium",
  description: "",
  barangay_id: "",
  zone_id: "",
  address_text: "",
  phone: "",
  gps_lat: "",
  gps_lng: "",
  captcha_answer: "",
};

function generateCaptcha() {
  const n1 = Math.floor(Math.random() * 9) + 1;
  const n2 = Math.floor(Math.random() * 9) + 1;
  return { n1, n2, answer: n1 + n2 };
}

function getDeviceHash(): string {
  const ua = navigator.userAgent;
  const lang = navigator.language;
  const str = ua + lang + screen.width + screen.height;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

export default function FreeReportPage() {
  const online = useOnlineStatus();
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [filteredZones, setFilteredZones] = useState<Zone[]>([]);

  const [form, setForm] = useState(initialForm);
  const [captcha, setCaptcha] = useState(generateCaptcha());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [setupWarning, setSetupWarning] = useState("");
  const [success, setSuccess] = useState<{ ticket: string; message: string } | null>(null);
  const [offlineQueued, setOfflineQueued] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "granted" | "denied">("idle");

  useEffect(() => {
    if (online && getPendingCount() > 0) {
      syncQueue(submitReport);
    }
  }, [online]);

  useEffect(() => {
    const loadLocationData = async () => {
      const [barangayRes, zoneRes] = await Promise.all([
        supabase.from("barangays").select("id, name").order("name"),
        supabase.from("zones").select("id, name, barangay_id").order("name"),
      ]);

      if (barangayRes.error || zoneRes.error) {
        setSetupWarning("Supabase setup incomplete: missing barangays/zones tables. Run migrations first.");
        return;
      }

      setSetupWarning("");
      setBarangays(barangayRes.data || []);
      setZones(zoneRes.data || []);
    };

    void loadLocationData();
  }, []);

  useEffect(() => {
    if (form.barangay_id) {
      setFilteredZones(zones.filter((z) => z.barangay_id === form.barangay_id));
    } else {
      setFilteredZones([]);
    }
    setForm((f) => ({ ...f, zone_id: "" }));
  }, [form.barangay_id, zones]);

  function resetFormState() {
    setForm(initialForm);
    setCaptcha(generateCaptcha());
    setGpsStatus("idle");
    setError("");
  }

  function requestGps() {
    if (!navigator.geolocation) {
      setGpsStatus("denied");
      return;
    }

    setGpsStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          gps_lat: pos.coords.latitude.toFixed(6),
          gps_lng: pos.coords.longitude.toFixed(6),
        }));
        setGpsStatus("granted");
      },
      () => setGpsStatus("denied"),
      { timeout: 8000 }
    );
  }

  async function submitReport(payload: Record<string, unknown>): Promise<{ ok: boolean; ticket?: string; error?: string }> {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    const url = `https://${projectId}.supabase.co/functions/v1/free_report_submit`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Submission failed" };
    return { ok: true, ticket: data.ticket_number };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOfflineQueued(false);

    if (parseInt(form.captcha_answer, 10) !== captcha.answer) {
      setError("Incorrect CAPTCHA answer. Please try again.");
      setCaptcha(generateCaptcha());
      setForm((f) => ({ ...f, captcha_answer: "" }));
      return;
    }

    const payload = {
      ...form,
      captcha_num1: String(captcha.n1),
      captcha_num2: String(captcha.n2),
      device_hash: getDeviceHash(),
    };

    if (!online) {
      enqueue(payload);
      setOfflineQueued(true);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitReport(payload);
      if (!result.ok) {
        setError(result.error || "Submission failed. Please try again.");
        setCaptcha(generateCaptcha());
        setForm((f) => ({ ...f, captcha_answer: "" }));
      } else {
        setSuccess({ ticket: result.ticket!, message: "Your incident report has been received." });
      }
    } catch {
      enqueue(payload);
      setOfflineQueued(true);
    } finally {
      setSubmitting(false);
    }
  }

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  if (offlineQueued) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#fff7ed_0%,_#ffffff_45%)] px-4 py-8">
        <div className="mx-auto max-w-xl space-y-6">
          <Card className="border-amber-300 bg-amber-50/90 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-800">
                <WifiOff className="h-5 w-5" /> Report queued offline
              </CardTitle>
              <CardDescription className="text-amber-700">
                Your report was saved locally and will auto-submit once your connection is back.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-amber-800">
              <strong>{getPendingCount()}</strong> report{getPendingCount() > 1 ? "s" : ""} waiting to sync.
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-3">
            <Button onClick={() => { setOfflineQueued(false); resetFormState(); }}>
              Submit another
            </Button>
            <Button variant="outline" asChild>
              <Link to="/free/status">Check status</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#ecfeff_0%,_#ffffff_45%)] px-4 py-8">
        <div className="mx-auto max-w-xl space-y-6">
          <Card className="border-emerald-300 bg-emerald-50/80 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" /> Report submitted
              </CardTitle>
              <CardDescription className="text-emerald-700">{success.message}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-emerald-200 bg-white p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Ticket number</div>
                <div className="mt-2 font-mono text-2xl font-bold">{success.ticket}</div>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Save this ticket. You can also send SMS: <strong>STATUS {success.ticket}</strong>
              </p>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/free/status">Check status</Link>
            </Button>
            <Button variant="outline" onClick={() => { setSuccess(null); resetFormState(); }}>
              Submit another
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#e0f2fe_0%,_#ffffff_50%)] px-4 py-6 sm:py-10">
      {submitting && (
        <FullScreenLoader
          title="Submitting report"
          subtitle="Please wait while we send your incident report..."
        />
      )}
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="rounded-2xl border border-sky-200/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Button size="icon" variant="ghost" asChild>
                  <Link to="/">
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Barangay Incident Report</h1>
              </div>
              <p className="pl-12 text-sm text-muted-foreground">Free Mode portal (zero-rated, text-first)</p>
            </div>
            <Badge className="bg-sky-600 text-white hover:bg-sky-600">Free Mode</Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 pl-12">
            <Button size="sm" variant="secondary" asChild><Link to="/">Home</Link></Button>
            <Button size="sm" variant="secondary" asChild><Link to="/free/status">Check Status</Link></Button>
            <Button size="sm" variant="secondary" asChild><Link to="/free/help">Help & Hotlines</Link></Button>
          </div>
        </header>

        <OfflineBanner />

        {error && (
          <Card className="border-destructive/40 bg-destructive/10">
            <CardContent className="py-3 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}
        {setupWarning && (
          <Card className="border-amber-300 bg-amber-50">
            <CardContent className="py-3 text-sm text-amber-800">{setupWarning}</CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Incident details</CardTitle>
              <CardDescription>Tell us what happened and where.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Category *</Label>
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Severity *</Label>
                  <Select value={form.severity} onValueChange={(v) => set("severity", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SEVERITIES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Barangay</Label>
                  <Select value={form.barangay_id} onValueChange={(v) => set("barangay_id", v)}>
                    <SelectTrigger><SelectValue placeholder="Select barangay (optional)" /></SelectTrigger>
                    <SelectContent>
                      {barangays.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {filteredZones.length > 0 && (
                  <div className="space-y-2">
                    <Label>Purok / Zone</Label>
                    <Select value={form.zone_id} onValueChange={(v) => set("zone_id", v)}>
                      <SelectTrigger><SelectValue placeholder="Select zone (optional)" /></SelectTrigger>
                      <SelectContent>
                        {filteredZones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Address / Landmark *</Label>
                <Input
                  value={form.address_text}
                  onChange={(e) => set("address_text", e.target.value)}
                  placeholder="Near barangay hall, Purok 3"
                  required
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label>Description *</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={5}
                  placeholder="Describe the incident in detail"
                />
                <p className="text-xs text-muted-foreground">{form.description.length}/1000</p>
              </div>

              <div className="space-y-2">
                <Label>GPS Coordinates (optional)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  {gpsStatus === "idle" && (
                    <Button type="button" variant="outline" size="sm" onClick={requestGps}>
                      <MapPin className="mr-2 h-4 w-4" /> Get my location
                    </Button>
                  )}
                  {gpsStatus === "loading" && <span className="text-sm text-muted-foreground">Getting location...</span>}
                  {gpsStatus === "granted" && (
                    <span className="inline-flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-1 text-sm text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> {form.gps_lat}, {form.gps_lng}
                    </span>
                  )}
                  {gpsStatus === "denied" && (
                    <span className="text-sm text-destructive">Location access denied. Use address field instead.</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Security and contact</CardTitle>
              <CardDescription>We use these to validate and follow up your report.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Mobile Number *</Label>
                <Input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value.replace(/[^0-9+]/g, ""))}
                  required
                  maxLength={13}
                  placeholder="09171234567"
                />
                <p className="text-xs text-muted-foreground">Format: 09XXXXXXXXX</p>
                {form.phone && !/^(09|\+639)\d{9}$/.test(form.phone.replace(/\s/g, "")) && (
                  <p className="text-xs text-destructive">Enter a valid PH mobile number (e.g. 09171234567).</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>CAPTCHA: {captcha.n1} + {captcha.n2} = ? *</Label>
                <Input
                  type="number"
                  value={form.captcha_answer}
                  onChange={(e) => set("captcha_answer", e.target.value)}
                  required
                  min={0}
                  max={99}
                  className="max-w-[160px]"
                  placeholder="Answer"
                />
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <Button type="submit" disabled={submitting} className="w-full" size="lg">
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting report...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Submit incident report
                </>
              )}
            </Button>
            {submitting && (
              <div className="overflow-hidden rounded-full bg-slate-200">
                <div className="h-1.5 w-1/2 animate-pulse rounded-full bg-sky-500" />
              </div>
            )}
            <div className="grid gap-2 text-center text-xs text-muted-foreground sm:grid-cols-3 sm:text-left">
              <p className="inline-flex items-center justify-center gap-1 sm:justify-start"><Clock3 className="h-3.5 w-3.5" /> 5 reports max/day</p>
              <p className="inline-flex items-center justify-center gap-1 sm:justify-start"><ShieldCheck className="h-3.5 w-3.5" /> CAPTCHA protected</p>
              <p className="inline-flex items-center justify-center gap-1 sm:justify-start"><WifiOff className="h-3.5 w-3.5" /> Offline queue enabled</p>
            </div>
          </div>
        </form>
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
