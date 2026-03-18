import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
  Clock3,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Send,
  Shield,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface Barangay { id: string; name: string; }
interface Zone { id: string; name: string; barangay_id: string; }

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

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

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
};

export default function OnlineReportPage() {
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [filteredZones, setFilteredZones] = useState<Zone[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [error, setError] = useState("");
  const [setupWarning, setSetupWarning] = useState("");
  const [success, setSuccess] = useState<{ ticket: string; message: string } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "granted" | "denied">("idle");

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

  function resetForm() {
    previews.forEach((url) => URL.revokeObjectURL(url));
    setForm(initialForm);
    setImages([]);
    setPreviews([]);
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
        setForm((f) => ({ ...f, gps_lat: pos.coords.latitude.toFixed(6), gps_lng: pos.coords.longitude.toFixed(6) }));
        setGpsStatus("granted");
      },
      () => setGpsStatus("denied"),
      { timeout: 8000 }
    );
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const files = Array.from(e.target.files || []);
    const remaining = MAX_IMAGES - images.length;

    const toAdd = files.slice(0, remaining).filter((f) => {
      if (f.size > MAX_FILE_SIZE) {
        setError(`File "${f.name}" exceeds 5MB limit.`);
        return false;
      }
      if (!f.type.startsWith("image/")) {
        setError(`File "${f.name}" is not an image.`);
        return false;
      }
      return true;
    });

    setImages((prev) => [...prev, ...toAdd]);
    const newPreviews = toAdd.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...newPreviews]);

    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeImage(index: number) {
    URL.revokeObjectURL(previews[index]);
    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.category) {
      setError("Please select a category.");
      return;
    }
    if (form.description.trim().length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }
    if (form.address_text.trim().length < 5) {
      setError("Address/landmark is required (min 5 chars).");
      return;
    }
    if (form.phone && form.phone.trim() && !/^(09|\+639)\d{9}$/.test(form.phone.replace(/\s/g, ""))) {
      setError("Invalid phone number format. Use 09XXXXXXXXX.");
      return;
    }

    setSubmitting(true);

    try {
      const uploadedPaths: string[] = [];
      if (images.length > 0) {
        setUploadProgress("Uploading images...");
        const tempId = crypto.randomUUID();

        for (let i = 0; i < images.length; i++) {
          const file = images[i];
          const ext = file.name.split(".").pop() || "jpg";
          const path = `${tempId}/${Date.now()}_${i}.${ext}`;

          setUploadProgress(`Uploading image ${i + 1} of ${images.length}...`);
          const { error: uploadErr } = await supabase.storage
            .from("incident-photos")
            .upload(path, file, { contentType: file.type });

          if (uploadErr) {
            console.error("Upload error:", uploadErr);
            setError(`Failed to upload image ${i + 1}. Please try again.`);
            setSubmitting(false);
            setUploadProgress("");
            return;
          }

          uploadedPaths.push(path);
        }
      }

      setUploadProgress("Submitting report...");
      const { data: fnData, error: fnError } = await supabase.functions.invoke("online_report_submit", {
        body: {
          ...form,
          image_paths: JSON.stringify(uploadedPaths),
        },
      });

      if (fnError) {
        setError("Submission failed. Please try again.");
        setSubmitting(false);
        setUploadProgress("");
        return;
      }

      if (fnData?.error) {
        setError(fnData.error);
      } else {
        setSuccess({ ticket: fnData.ticket_number, message: fnData.message });
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
      setUploadProgress("");
    }
  }

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#dcfce7_0%,_#ffffff_45%)] px-4 py-8">
        <div className="mx-auto max-w-xl">
          <Card className="border-emerald-300 bg-emerald-50/80 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-emerald-800">
                <CheckCircle className="h-5 w-5" /> Report submitted
              </CardTitle>
              <CardDescription className="text-emerald-700">{success.message}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-lg border border-emerald-200 bg-white p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Ticket number</div>
                <div className="mt-1 font-mono text-2xl font-bold">{success.ticket}</div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild><Link to="/free/status">Check status</Link></Button>
                <Button variant="outline" onClick={() => { setSuccess(null); resetForm(); }}>
                  Submit another
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#cffafe_0%,_#ffffff_50%)] px-4 py-6 sm:py-10">
      {submitting && (
        <FullScreenLoader
          title="Submitting report"
          subtitle={uploadProgress || "Please wait while we process your report..."}
        />
      )}
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-2xl border border-cyan-200/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" asChild>
                  <Link to="/"><ArrowLeft className="h-4 w-4" /></Link>
                </Button>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Online incident report</h1>
              </div>
              <p className="pl-12 text-sm text-muted-foreground">Full mode with photo uploads and real-time processing</p>
            </div>
            <Badge className="bg-cyan-600 text-white hover:bg-cyan-600">Online Mode</Badge>
          </div>
        </header>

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

        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Incident details</CardTitle>
                <CardDescription>Describe the situation and its urgency.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Incident category *</Label>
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

                <div className="space-y-2">
                  <Label>Description *</Label>
                  <Textarea
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder="Describe what happened, who is affected, and immediate risks."
                    rows={5}
                    maxLength={2000}
                  />
                  <p className="text-xs text-muted-foreground">{form.description.length}/2000 characters</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Location details</CardTitle>
                <CardDescription>Help responders locate the incident quickly.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
                    maxLength={200}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {gpsStatus === "idle" && (
                    <Button type="button" variant="outline" size="sm" onClick={requestGps}>
                      <MapPin className="mr-2 h-4 w-4" /> Get my location
                    </Button>
                  )}
                  {gpsStatus === "loading" && <span className="text-sm text-muted-foreground">Getting location...</span>}
                  {gpsStatus === "granted" && (
                    <span className="inline-flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-1 text-sm text-emerald-700">
                      <CheckCircle className="h-4 w-4" /> {form.gps_lat}, {form.gps_lng}
                    </span>
                  )}
                  {gpsStatus === "denied" && (
                    <span className="text-xs text-destructive">Location access denied. Enter location manually above.</span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" /> Photos
                </CardTitle>
                <CardDescription>Attach up to {MAX_IMAGES} photos (5MB max each).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {previews.length > 0 && (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {previews.map((src, i) => (
                      <div key={i} className="group relative aspect-square overflow-hidden rounded-lg border bg-slate-100">
                        <img src={src} alt={`Preview ${i + 1}`} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeImage(i)}
                          className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {images.length < MAX_IMAGES && (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFiles}
                      className="hidden"
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="mr-2 h-4 w-4" /> Add photos
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Contact (optional)</CardTitle>
                <CardDescription>For SMS updates and follow-up if needed.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Label>Mobile phone</Label>
                <Input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value.replace(/[^0-9+]/g, ""))}
                  placeholder="09171234567"
                  maxLength={13}
                />
                <p className="text-xs text-muted-foreground">Format: 09XXXXXXXXX</p>
                {form.phone && !/^(09|\+639)\d{9}$/.test(form.phone.replace(/\s/g, "")) && (
                  <p className="text-xs text-destructive">Enter a valid PH mobile number (e.g. 09171234567).</p>
                )}
              </CardContent>
            </Card>

            <Button type="submit" disabled={submitting} className="w-full" size="lg">
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {uploadProgress || "Submitting report..."}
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
                <div className="h-1.5 w-2/3 animate-pulse rounded-full bg-cyan-500" />
              </div>
            )}
          </form>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Before you submit</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p className="inline-flex items-center gap-2"><Shield className="h-4 w-4" /> Keep details factual and specific.</p>
                <p className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4" /> Critical cases should also be called in directly.</p>
                <p className="inline-flex items-center gap-2"><ImageIcon className="h-4 w-4" /> Blurry photos may delay verification.</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Current upload</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <p>{images.length}/{MAX_IMAGES} image{images.length === 1 ? "" : "s"} selected</p>
                {uploadProgress && <p className="mt-2 font-medium text-foreground">{uploadProgress}</p>}
              </CardContent>
            </Card>
          </div>
        </div>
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
