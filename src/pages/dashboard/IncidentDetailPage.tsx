import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Clock, MessageSquare, CheckCircle, AlertCircle, User, ImageIcon, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface Incident {
  id: string;
  ticket_number: string;
  category: string;
  severity: string;
  status: string;
  source: string;
  reporter_phone: string | null;
  address_text: string;
  description: string;
  gps_lat: number | null;
  gps_lng: number | null;
  created_at: string;
  updated_at: string;
  barangays: { name: string } | null;
  zones: { name: string } | null;
}

interface StatusHistory {
  id: string;
  old_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
  changed_by: string | null;
}

interface Comment {
  id: string;
  body: string;
  is_internal: boolean;
  created_at: string;
  author_id: string | null;
}

interface IncidentImage {
  id: string;
  storage_path: string;
  file_name: string;
  file_size: number | null;
  created_at: string;
}

interface StaffMember {
  id: string;
  full_name: string;
}

interface IncidentAssignment {
  id: string;
  assigned_to: string;
  created_at: string;
}

const STATUS_FLOW = ["submitted","under_review","verified","assigned","in_progress","resolved","closed","rejected"];

const STATUS_COLORS: Record<string, string> = {
  submitted: "text-blue-700 bg-blue-50",
  under_review: "text-yellow-700 bg-yellow-50",
  verified: "text-green-700 bg-green-50",
  assigned: "text-purple-700 bg-purple-50",
  in_progress: "text-orange-700 bg-orange-50",
  resolved: "text-emerald-700 bg-emerald-50",
  closed: "text-gray-700 bg-gray-50",
  rejected: "text-red-700 bg-red-50",
};

export default function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, role } = useAuth();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [history, setHistory] = useState<StatusHistory[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);
  const [images, setImages] = useState<IncidentImage[]>([]);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");

  const [commentBody, setCommentBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  const [assignTeam, setAssignTeam] = useState<string[]>([]);
  const [assigning, setAssigning] = useState(false);
  const canAssignTeam = role?.role === "admin" || role?.role === "super_admin";

  useEffect(() => {
    if (!id) return;
    fetchAll();
  }, [id]);

  async function fetchAll() {
    setLoading(true);
    const [incRes, histRes, commRes, staffRes, imgRes, assignRes] = await Promise.all([
      supabase.from("incidents").select("*, barangays(name), zones(name)").eq("id", id!).single(),
      supabase.from("incident_status_history").select("*").eq("incident_id", id!).order("created_at", { ascending: true }),
      supabase.from("incident_comments").select("*").eq("incident_id", id!).order("created_at", { ascending: true }),
      supabase.from("staff_profiles").select("id, full_name").limit(100),
      supabase.from("incident_images").select("*").eq("incident_id", id!).order("created_at", { ascending: true }),
      supabase.from("incident_assignments").select("id, assigned_to, created_at").eq("incident_id", id!).order("created_at", { ascending: false }),
    ]);
    if (incRes.data) setIncident(incRes.data as unknown as Incident);
    if (histRes.data) setHistory(histRes.data as StatusHistory[]);
    if (commRes.data) setComments(commRes.data as Comment[]);
    if (staffRes.data) setStaff(staffRes.data as StaffMember[]);
    if (imgRes.data) setImages(imgRes.data as IncidentImage[]);
    if (assignRes.data) setAssignments(assignRes.data as IncidentAssignment[]);
    setLoading(false);
  }

  async function handleStatusChange() {
    if (!newStatus || !incident) return;
    setUpdatingStatus(true);
    setStatusError("");

    const { error: updateError } = await supabase.from("incidents").update({ status: newStatus }).eq("id", incident.id);
    if (updateError) {
      setStatusError("Failed to update report status. Please check your permissions.");
      setUpdatingStatus(false);
      return;
    }

    const { error: historyError } = await supabase.from("incident_status_history").insert({
      incident_id: incident.id,
      old_status: incident.status,
      new_status: newStatus,
      changed_by: user?.id,
      note: statusNote || null,
    });
    if (historyError) {
      setStatusError("Status updated, but history log failed to save.");
    }

    setStatusNote("");
    setNewStatus("");
    await fetchAll();
    setUpdatingStatus(false);
  }

  async function handleComment() {
    if (!commentBody.trim() || !incident) return;
    setPostingComment(true);
    await supabase.from("incident_comments").insert({
      incident_id: incident.id,
      author_id: user?.id,
      body: commentBody.trim(),
      is_internal: isInternal,
    });
    setCommentBody("");
    setIsInternal(false);
    fetchAll();
    setPostingComment(false);
  }

  async function handleAssignTeam() {
    if (!incident || assignTeam.length === 0 || !canAssignTeam) return;

    const alreadyAssigned = new Set(assignments.map((a) => a.assigned_to));
    const newAssignees = assignTeam.filter((userId) => !alreadyAssigned.has(userId));
    if (newAssignees.length === 0) {
      setAssignTeam([]);
      return;
    }

    setAssigning(true);
    await supabase.from("incident_assignments").insert(
      newAssignees.map((userId) => ({
        incident_id: incident.id,
        assigned_to: userId,
        assigned_by: user?.id,
      }))
    );
    setAssignTeam([]);
    fetchAll();
    setAssigning(false);
  }

  function toggleAssignee(userId: string) {
    setAssignTeam((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-muted-foreground">
        Loading incident...
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Incident not found. <Link to="/dashboard" className="text-primary hover:underline">Go back</Link>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6 flex items-start gap-4">
        <Link to="/dashboard" className="mt-1">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-xl font-bold text-foreground">{incident.ticket_number}</h1>
            <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${STATUS_COLORS[incident.status] || ""}`}>
              {incident.status.replace(/_/g, " ")}
            </span>
            <span className="rounded-full border px-2 py-0.5 text-xs capitalize text-muted-foreground">
              {incident.severity}
            </span>
            <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              via {incident.source.replace("_", " ")}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Filed {new Date(incident.created_at).toLocaleString("en-PH", { dateStyle: "full", timeStyle: "short" })}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Details + Timeline + Comments */}
        <div className="lg:col-span-2 space-y-5">
          {/* Incident Details */}
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-4 font-semibold text-foreground">Incident Details</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <DetailItem label="Category" value={<span className="capitalize">{incident.category}</span>} />
              <DetailItem label="Severity" value={<span className="capitalize">{incident.severity}</span>} />
              <DetailItem label="Barangay" value={incident.barangays?.name ?? "—"} />
              <DetailItem label="Zone / Purok" value={incident.zones?.name ?? "—"} />
              <DetailItem label="Reporter Phone" value={incident.reporter_phone ?? "Anonymous"} />
              <DetailItem label="Source" value={incident.source.replace("_", " ")} />
            </dl>
            <div className="mt-4 border-t pt-4">
              <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Address / Landmark</div>
              <p className="text-sm text-foreground">{incident.address_text}</p>
            </div>
            {incident.gps_lat && (
              <div className="mt-3">
                <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">GPS Coordinates</div>
                <p className="font-mono text-sm text-foreground">{incident.gps_lat}, {incident.gps_lng}</p>
              </div>
            )}
            <div className="mt-4 border-t pt-4">
              <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Description</div>
              <p className="whitespace-pre-line text-sm text-foreground">{incident.description}</p>
            </div>
          </div>

          {/* Uploaded Photos */}
          {images.length > 0 && (
            <div className="rounded-lg border bg-card p-5">
              <h2 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
                <ImageIcon className="h-4 w-4" /> Photos ({images.length})
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((img) => {
                  const { data } = supabase.storage.from("incident-photos").getPublicUrl(img.storage_path);
                  return (
                    <button
                      key={img.id}
                      onClick={() => setLightboxImg(data.publicUrl)}
                      className="group relative aspect-square overflow-hidden rounded-md border bg-muted"
                    >
                      <img
                        src={data.publicUrl}
                        alt={img.file_name}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-black/50 px-2 py-1 text-xs text-white truncate">
                        {img.file_name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lightbox */}
          <Dialog open={!!lightboxImg} onOpenChange={() => setLightboxImg(null)}>
            <DialogContent className="max-w-3xl p-2">
              {lightboxImg && (
                <img src={lightboxImg} alt="Incident photo" className="w-full rounded" />
              )}
            </DialogContent>
          </Dialog>

          {/* Status Timeline */}
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-4 font-semibold text-foreground">Status Timeline</h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No status changes yet.</p>
            ) : (
              <ol className="space-y-4">
                {history.map((h, idx) => (
                  <li key={h.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`h-2.5 w-2.5 rounded-full ${idx === history.length - 1 ? "bg-primary" : "bg-muted-foreground/40"}`} />
                      {idx < history.length - 1 && <div className="mt-1 h-full w-px bg-border" />}
                    </div>
                    <div className="pb-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        {h.old_status && <span className="text-muted-foreground capitalize">{h.old_status.replace(/_/g, " ")}</span>}
                        {h.old_status && <span className="text-muted-foreground">→</span>}
                        <span className="capitalize">{h.new_status.replace(/_/g, " ")}</span>
                      </div>
                      {h.note && <p className="mt-0.5 text-xs text-muted-foreground">{h.note}</p>}
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(h.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Comments */}
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-4 font-semibold text-foreground">Comments</h2>
            <div className="mb-4 space-y-3">
              {comments.length === 0 && (
                <p className="text-sm text-muted-foreground">No comments yet.</p>
              )}
              {comments.map((c) => (
                <div key={c.id} className={`rounded-md border p-3 ${c.is_internal ? "border-yellow-200 bg-yellow-50" : "bg-muted/30"}`}>
                  {c.is_internal && (
                    <span className="mb-1 inline-block rounded bg-yellow-200 px-1.5 py-0.5 text-xs font-bold text-yellow-800">
                      INTERNAL
                    </span>
                  )}
                  <p className="text-sm text-foreground">{c.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(c.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Textarea
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Add a comment..."
                rows={3}
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                  Internal note (staff only)
                </label>
                <Button size="sm" onClick={handleComment} disabled={postingComment || !commentBody.trim()}>
                  {postingComment ? "Posting..." : "Post Comment"}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="space-y-5">
          {/* Update Status */}
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-4 font-semibold text-foreground">Update Status</h2>
            <div className="space-y-3">
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue placeholder="Select new status..." /></SelectTrigger>
                <SelectContent>
                  {STATUS_FLOW.filter((s) => s !== incident.status).map((s) => (
                    <SelectItem key={s} value={s}>
                      <span className="capitalize">{s.replace(/_/g, " ")}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Add a note for this status change (optional)"
                rows={2}
              />
              <Button onClick={handleStatusChange} disabled={updatingStatus || !newStatus} className="w-full">
                {updatingStatus ? "Updating..." : "Update Status"}
              </Button>
              {statusError && (
                <p className="text-xs text-destructive">{statusError}</p>
              )}
            </div>
          </div>

          {/* Assign Team */}
          {canAssignTeam && (
            <div className="rounded-lg border bg-card p-5">
              <h2 className="mb-4 font-semibold text-foreground">Assign Team</h2>
              <div className="space-y-3">
                <div className="max-h-56 space-y-2 overflow-auto rounded-md border p-3">
                  {staff.length === 0 && (
                    <p className="text-sm text-muted-foreground">No staff members available.</p>
                  )}
                  {staff.map((member) => {
                    const isAssigned = assignments.some((a) => a.assigned_to === member.id);
                    const checked = assignTeam.includes(member.id);
                    return (
                      <label key={member.id} className={`flex items-center justify-between rounded px-2 py-1.5 text-sm ${isAssigned ? "bg-muted/60 text-muted-foreground" : "hover:bg-muted/40"}`}>
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isAssigned}
                            onChange={() => toggleAssignee(member.id)}
                          />
                          {member.full_name}
                        </span>
                        {isAssigned && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                            Assigned
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
                <Button onClick={handleAssignTeam} disabled={assigning || assignTeam.length === 0} className="w-full" variant="outline">
                  {assigning ? "Assigning..." : `Assign selected (${assignTeam.length})`}
                </Button>
              </div>
            </div>
          )}

          {/* SLA Timer */}
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-3 font-semibold text-foreground">SLA Timer</h2>
            <SLATimer createdAt={incident.created_at} status={incident.status} severity={incident.severity} />
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
    </div>
  );
}

function SLATimer({ createdAt, status, severity }: { createdAt: string; status: string; severity: string }) {
  const TARGETS: Record<string, number> = { critical: 2, high: 8, medium: 24, low: 72 };
  const targetHours = TARGETS[severity] ?? 24;
  const elapsed = (Date.now() - new Date(createdAt).getTime()) / 3600000;
  const pct = Math.min(100, (elapsed / targetHours) * 100);
  const isDone = ["resolved","closed","rejected"].includes(status);
  const isBreached = elapsed > targetHours && !isDone;

  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground mb-1">
        <span>{isDone ? "Completed" : isBreached ? "SLA Breached" : "Within SLA"}</span>
        <span>Target: {targetHours}h</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${isBreached ? "bg-destructive" : pct > 75 ? "bg-yellow-500" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 text-xs text-muted-foreground">
        Elapsed: {elapsed < 1 ? `${Math.round(elapsed * 60)}m` : `${elapsed.toFixed(1)}h`}
      </div>
    </div>
  );
}
