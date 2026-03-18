import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Eye, CheckCircle, XCircle, RefreshCw } from "lucide-react";

interface SMSIncident {
  id: string;
  ticket_number: string;
  category: string;
  severity: string;
  status: string;
  reporter_phone: string | null;
  address_text: string;
  description: string;
  created_at: string;
}

export default function SMSQueuePage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<SMSIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    fetchSMSQueue();
    const channel = supabase
      .channel("sms-queue")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, fetchSMSQueue)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  async function fetchSMSQueue() {
    setLoading(true);
    const { data } = await supabase
      .from("incidents")
      .select("id, ticket_number, category, severity, status, reporter_phone, address_text, description, created_at")
      .eq("source", "sms")
      .eq("status", "under_review")
      .order("created_at", { ascending: true });
    if (data) setIncidents(data as SMSIncident[]);
    setLoading(false);
  }

  async function handleApprove(id: string, currentStatus: string) {
    setProcessing(id);
    await supabase.from("incidents").update({ status: "submitted" }).eq("id", id);
    await supabase.from("incident_status_history").insert({
      incident_id: id,
      old_status: "under_review",
      new_status: "submitted",
      changed_by: user?.id,
      note: "Approved by staff from SMS review queue",
    });
    fetchSMSQueue();
    setProcessing(null);
  }

  async function handleReject(id: string) {
    setProcessing(id);
    await supabase.from("incidents").update({ status: "rejected" }).eq("id", id);
    await supabase.from("incident_status_history").insert({
      incident_id: id,
      old_status: "under_review",
      new_status: "rejected",
      changed_by: user?.id,
      note: "Rejected from SMS review queue",
    });
    fetchSMSQueue();
    setProcessing(null);
  }

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">SMS Review Queue</h1>
          <p className="text-sm text-muted-foreground">
            Reports from first-time SMS senders requiring manual approval
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchSMSQueue}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="mb-4 rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
        <strong>Review policy:</strong> New phone numbers that have never sent SMS before are held in this queue.
        Verify the report is genuine before approving or rejecting.
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticket</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Received</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">Loading...</TableCell>
              </TableRow>
            ) : incidents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No SMS reports pending review. ✓
                </TableCell>
              </TableRow>
            ) : (
              incidents.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="font-mono text-xs font-bold">{i.ticket_number}</TableCell>
                  <TableCell className="font-mono text-xs">{i.reporter_phone}</TableCell>
                  <TableCell className="capitalize text-xs">{i.category}</TableCell>
                  <TableCell className="max-w-[120px] truncate text-xs text-muted-foreground">{i.address_text}</TableCell>
                  <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">{i.description}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(i.created_at).toLocaleString("en-PH", { dateStyle: "short", timeStyle: "short" })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost" size="icon"
                        disabled={processing === i.id}
                        onClick={() => handleApprove(i.id, i.status)}
                        title="Approve"
                        className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                      >
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        disabled={processing === i.id}
                        onClick={() => handleReject(i.id)}
                        title="Reject"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" asChild>
                        <Link to={`/dashboard/incident/${i.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className="border-t px-4 py-3 text-xs text-muted-foreground">
          {incidents.length} pending review
        </div>
      </div>
    </div>
  );
}
