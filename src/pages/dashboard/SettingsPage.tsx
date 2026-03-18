import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2, Plus, ShieldBan, Filter } from "lucide-react";

interface Ban {
  id: string;
  type: string;
  value: string;
  reason: string | null;
  created_at: string;
  expires_at: string | null;
}

interface KeywordFilter {
  id: string;
  pattern: string;
  created_at: string;
}

interface StaffMember {
  id: string;
  full_name: string;
  phone: string | null;
  barangay_id: string | null;
  barangays: { name: string } | null;
  staff_roles: { role: string }[];
}

export default function SettingsPage() {
  const { user, role } = useAuth();
  const [bans, setBans] = useState<Ban[]>([]);
  const [keywords, setKeywords] = useState<KeywordFilter[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const [newBanValue, setNewBanValue] = useState("");
  const [newBanReason, setNewBanReason] = useState("");
  const [newKeyword, setNewKeyword] = useState("");

  const canManage = role?.role === "super_admin" || role?.role === "admin";

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    const [bansRes, kwRes, staffRes] = await Promise.all([
      supabase.from("bans").select("*").order("created_at", { ascending: false }),
      supabase.from("keyword_filters").select("*").order("created_at", { ascending: false }),
      supabase.from("staff_profiles").select("*, barangays(name), staff_roles(role)").order("full_name"),
    ]);
    if (bansRes.data) setBans(bansRes.data as Ban[]);
    if (kwRes.data) setKeywords(kwRes.data as KeywordFilter[]);
    if (staffRes.data) setStaff(staffRes.data as unknown as StaffMember[]);
  }

  async function addBan() {
    if (!newBanValue.trim()) return;
    await supabase.from("bans").insert({
      type: "phone",
      value: newBanValue.trim(),
      reason: newBanReason.trim() || null,
      banned_by: user?.id,
    });
    setNewBanValue("");
    setNewBanReason("");
    fetchAll();
  }

  async function removeBan(id: string) {
    await supabase.from("bans").delete().eq("id", id);
    fetchAll();
  }

  async function addKeyword() {
    if (!newKeyword.trim()) return;
    await supabase.from("keyword_filters").insert({
      pattern: newKeyword.trim(),
      created_by: user?.id,
    });
    setNewKeyword("");
    fetchAll();
  }

  async function removeKeyword(id: string) {
    await supabase.from("keyword_filters").delete().eq("id", id);
    fetchAll();
  }

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage bans, keyword filters, and staff</p>
      </div>

      <Tabs defaultValue="staff">
        <TabsList className="mb-6">
          <TabsTrigger value="staff">Staff Members</TabsTrigger>
          <TabsTrigger value="bans">Ban List</TabsTrigger>
          <TabsTrigger value="keywords">Keyword Filters</TabsTrigger>
        </TabsList>

        {/* Staff Tab */}
        <TabsContent value="staff">
          <div className="rounded-lg border bg-card">
            <div className="border-b p-4">
              <h2 className="font-semibold text-foreground">Staff Members</h2>
              <p className="text-xs text-muted-foreground">Staff accounts are created via the authentication system</p>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Barangay</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Phone</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No staff registered yet.</TableCell>
                  </TableRow>
                ) : (
                  staff.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium text-foreground">{s.full_name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.barangays?.name ?? "—"}</TableCell>
                      <TableCell>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium capitalize text-primary">
                          {s.staff_roles?.[0]?.role?.replace(/_/g, " ") ?? "staff"}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.phone ?? "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Bans Tab */}
        <TabsContent value="bans">
          {canManage && (
            <div className="mb-4 rounded-lg border bg-card p-4">
              <h3 className="mb-3 font-medium text-foreground">Add Phone Ban</h3>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={newBanValue}
                  onChange={(e) => setNewBanValue(e.target.value)}
                  placeholder="Phone number (e.g. 09171234567)"
                  className="flex-1"
                  style={{ minWidth: 160 }}
                />
                <Input
                  value={newBanReason}
                  onChange={(e) => setNewBanReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className="flex-1"
                  style={{ minWidth: 160 }}
                />
                <Button onClick={addBan} disabled={!newBanValue.trim()}>
                  <ShieldBan className="mr-2 h-4 w-4" />
                  Ban
                </Button>
              </div>
            </div>
          )}
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Banned At</TableHead>
                  <TableHead>Expires</TableHead>
                  {canManage && <TableHead></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {bans.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No bans. ✓</TableCell>
                  </TableRow>
                ) : (
                  bans.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="capitalize text-xs">{b.type}</TableCell>
                      <TableCell className="font-mono text-xs">{b.value}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{b.reason ?? "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(b.created_at).toLocaleDateString("en-PH")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {b.expires_at ? new Date(b.expires_at).toLocaleDateString("en-PH") : "Permanent"}
                      </TableCell>
                      {canManage && (
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => removeBan(b.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Keywords Tab */}
        <TabsContent value="keywords">
          {canManage && (
            <div className="mb-4 rounded-lg border bg-card p-4">
              <h3 className="mb-3 font-medium text-foreground">Add Keyword Filter</h3>
              <p className="mb-2 text-xs text-muted-foreground">Enter a regex pattern. SMS messages matching this will be auto-rejected.</p>
              <div className="flex gap-2">
                <Input
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder="e.g. spam|scam|fake (regex)"
                  className="flex-1 font-mono"
                />
                <Button onClick={addKeyword} disabled={!newKeyword.trim()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
          )}
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pattern (Regex)</TableHead>
                  <TableHead>Added</TableHead>
                  {canManage && <TableHead></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {keywords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-10 text-center text-muted-foreground">No keyword filters.</TableCell>
                  </TableRow>
                ) : (
                  keywords.map((k) => (
                    <TableRow key={k.id}>
                      <TableCell className="font-mono text-sm text-foreground">{k.pattern}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(k.created_at).toLocaleDateString("en-PH")}
                      </TableCell>
                      {canManage && (
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => removeKeyword(k.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
