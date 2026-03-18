import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Search, RefreshCw, Eye } from "lucide-react";

interface Incident {
  id: string;
  ticket_number: string;
  category: string;
  severity: string;
  status: string;
  source: string;
  address_text: string;
  created_at: string;
  barangays: { name: string } | null;
}

interface IncidentDetail extends Incident {
  description: string;
  reporter_phone: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  updated_at: string;
  zones: { name: string } | null;
}

const STATUS_COLORS: Record<string, string> = {
  submitted: "bg-blue-100 text-blue-800",
  under_review: "bg-yellow-100 text-yellow-800",
  verified: "bg-green-100 text-green-800",
  assigned: "bg-purple-100 text-purple-800",
  in_progress: "bg-orange-100 text-orange-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-100 text-gray-700",
  rejected: "bg-red-100 text-red-800",
};

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-gray-100 text-gray-700",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800",
};

const SOURCE_LABELS: Record<string, string> = {
  web_free: "Web (Free)",
  sms: "SMS",
  app: "App",
};

const STATUS_OPTIONS = [
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "verified", label: "Verified" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "Responded" },
  { value: "resolved", label: "Done" },
  { value: "closed", label: "Closed" },
  { value: "rejected", label: "Rejected" },
];

export default function IncidentQueuePage() {
  const { role, user } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [selectedIncident, setSelectedIncident] = useState<IncidentDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusDraft, setStatusDraft] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const canUpdateStatus = role?.role === "super_admin" || role?.role === "admin" || role?.role === "staff";

  useEffect(() => {
    fetchIncidents();
    // Realtime subscription
    const channel = supabase
      .channel("incidents-queue")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, () => fetchIncidents())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  async function fetchIncidents() {
    setLoading(true);
    const { data } = await supabase
      .from("incidents")
      .select("id, ticket_number, category, severity, status, source, address_text, created_at, barangays(name)")
      .order("created_at", { ascending: false })
      .limit(500);
    if (data) setIncidents(data as unknown as Incident[]);
    setLoading(false);
  }

  async function openIncidentDetail(incidentId: string) {
    setDetailLoading(true);
    setDetailOpen(true);

    const { data } = await supabase
      .from("incidents")
      .select("id, ticket_number, category, severity, status, source, address_text, created_at, updated_at, description, reporter_phone, gps_lat, gps_lng, barangays(name), zones(name)")
      .eq("id", incidentId)
      .single();

    const incident = (data as IncidentDetail) || null;
    setSelectedIncident(incident);
    setStatusDraft(incident?.status ?? "");
    setDetailLoading(false);
  }

  async function handleStatusUpdateFromModal() {
    if (!selectedIncident || !statusDraft || statusDraft === selectedIncident.status) return;
    setUpdatingStatus(true);
    setStatusError("");

    const oldStatus = selectedIncident.status;
    const { error: updateError } = await supabase.from("incidents").update({ status: statusDraft }).eq("id", selectedIncident.id);
    if (updateError) {
      setStatusError("Failed to update report status. Please check your permissions.");
      setUpdatingStatus(false);
      return;
    }

    const { error: historyError } = await supabase.from("incident_status_history").insert({
      incident_id: selectedIncident.id,
      old_status: oldStatus,
      new_status: statusDraft,
      changed_by: user?.id,
      note: statusNote.trim() || null,
    });
    if (historyError) {
      setStatusError("Status updated, but history log failed to save.");
    }

    setStatusNote("");
    await Promise.all([fetchIncidents(), openIncidentDetail(selectedIncident.id)]);
    setUpdatingStatus(false);
  }

  const filtered = incidents.filter((i) => {
    if (statusFilter !== "all" && i.status !== statusFilter) return false;
    if (categoryFilter !== "all" && i.category !== categoryFilter) return false;
    if (severityFilter !== "all" && i.severity !== severityFilter) return false;
    if (sourceFilter !== "all" && i.source !== sourceFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!i.ticket_number.toLowerCase().includes(q) && !i.address_text.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  // Stats
  const stats = {
    total: incidents.length,
    open: incidents.filter((i) => !["resolved","closed","rejected"].includes(i.status)).length,
    critical: incidents.filter((i) => i.severity === "critical").length,
    sms: incidents.filter((i) => i.source === "sms").length,
  };

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Incident Queue</h1>
        <p className="text-sm text-muted-foreground">Municipality-wide incident reports</p>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total", value: stats.total },
          { label: "Open", value: stats.open, highlight: true },
          { label: "Critical", value: stats.critical, red: true },
          { label: "Via SMS", value: stats.sms },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-4">
            <div className={`text-2xl font-bold ${s.red ? "text-destructive" : s.highlight ? "text-primary" : "text-foreground"}`}>
              {s.value}
            </div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1" style={{ minWidth: 160 }}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket or address..."
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {["submitted","under_review","verified","assigned","in_progress","resolved","closed","rejected"].map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {["flood","fire","medical","crime","infrastructure","environmental","utility","other"].map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severities</SelectItem>
            {["low","medium","high","critical"].map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Source" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="web_free">Web Free</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="app">App</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchIncidents}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticket</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Barangay</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Date</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  Loading incidents...
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  No incidents found.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <button
                      onClick={() => openIncidentDetail(i.id)}
                      className="font-mono text-xs font-bold text-primary hover:underline"
                    >
                      {i.ticket_number}
                    </button>
                  </TableCell>
                  <TableCell className="capitalize">{i.category}</TableCell>
                  <TableCell>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${SEVERITY_COLORS[i.severity]}`}>
                      {i.severity}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[i.status]}`}>
                      {i.status.replace(/_/g, " ")}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">{SOURCE_LABELS[i.source] || i.source}</TableCell>
                  <TableCell className="text-xs">{i.barangays?.name ?? "—"}</TableCell>
                  <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">{i.address_text}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(i.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => openIncidentDetail(i.id)}>
                      <span className="sr-only">View report details</span>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className="border-t px-4 py-3 text-xs text-muted-foreground">
          Showing {filtered.length} of {incidents.length} incidents
        </div>
      </div>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedIncident?.ticket_number || "Report details"}</DialogTitle>
            <DialogDescription>
              {detailLoading ? "Loading report information..." : "Quick view of the selected incident report."}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-6 text-sm text-muted-foreground">Loading...</div>
          ) : !selectedIncident ? (
            <div className="py-6 text-sm text-muted-foreground">No details found.</div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <DetailField label="Category" value={selectedIncident.category} capitalize />
                <DetailField label="Severity" value={selectedIncident.severity} capitalize />
                <DetailField label="Status" value={selectedIncident.status.replace(/_/g, " ")} capitalize />
                <DetailField label="Source" value={SOURCE_LABELS[selectedIncident.source] || selectedIncident.source} />
                <DetailField label="Barangay" value={selectedIncident.barangays?.name || "—"} />
                <DetailField label="Zone / Purok" value={selectedIncident.zones?.name || "—"} />
              </div>

              <div className="rounded-md border p-3">
                <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Address</div>
                <p>{selectedIncident.address_text}</p>
              </div>

              <div className="rounded-md border p-3">
                <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Description</div>
                <p className="whitespace-pre-line">{selectedIncident.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DetailField label="Reporter Phone" value={selectedIncident.reporter_phone || "Anonymous"} />
                <DetailField
                  label="Reported"
                  value={new Date(selectedIncident.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
                />
                <DetailField
                  label="Updated"
                  value={new Date(selectedIncident.updated_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
                />
                <DetailField
                  label="GPS"
                  value={
                    selectedIncident.gps_lat && selectedIncident.gps_lng
                      ? `${selectedIncident.gps_lat}, ${selectedIncident.gps_lng}`
                      : "—"
                  }
                />
              </div>

              {canUpdateStatus && (
                <div className="space-y-3 rounded-md border p-3">
                  <div className="text-xs font-semibold uppercase text-muted-foreground">Update status</div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select value={statusDraft} onValueChange={setStatusDraft}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleStatusUpdateFromModal}
                      disabled={updatingStatus || !statusDraft || statusDraft === selectedIncident.status}
                    >
                      {updatingStatus ? "Updating..." : "Update report"}
                    </Button>
                  </div>
                  <Textarea
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Optional note for this status update"
                    rows={2}
                  />
                  {statusError && (
                    <p className="text-xs text-destructive">{statusError}</p>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <Button asChild>
                  <Link to={`/dashboard/incident/${selectedIncident.id}`}>Open full page</Link>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailField({
  label,
  value,
  capitalize = false,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <div className="rounded-md border p-2.5">
      <div className="text-[11px] font-semibold uppercase text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-sm ${capitalize ? "capitalize" : ""}`}>{value}</div>
    </div>
  );
}
