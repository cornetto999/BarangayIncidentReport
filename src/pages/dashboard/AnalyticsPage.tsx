import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

interface ChartData {
  name: string;
  value: number;
}

const COLORS = ["#2563eb","#dc2626","#16a34a","#d97706","#7c3aed","#0891b2","#be185d","#374151"];
const CATEGORY_EMOJI: Record<string, string> = {
  flood: "🌊", fire: "🔥", medical: "🚑", crime: "🚨",
  infrastructure: "🏗️", environmental: "🌿", utility: "⚡", other: "📋",
};

export default function AnalyticsPage() {
  const [byCategory, setByCategory] = useState<ChartData[]>([]);
  const [bySeverity, setBySeverity] = useState<ChartData[]>([]);
  const [byStatus, setByStatus] = useState<ChartData[]>([]);
  const [bySource, setBySource] = useState<ChartData[]>([]);
  const [byBarangay, setByBarangay] = useState<ChartData[]>([]);
  const [byDay, setByDay] = useState<{ date: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [slaStats, setSlaStats] = useState({ total: 0, resolved: 0, breached: 0 });

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function loadAnalytics() {
    setLoading(true);

    const { data: incidents } = await supabase
      .from("incidents")
      .select("category, severity, status, source, barangay_id, created_at, updated_at, barangays(name)");

    if (!incidents) { setLoading(false); return; }

    // By category
    const catCount: Record<string, number> = {};
    const sevCount: Record<string, number> = {};
    const statusCount: Record<string, number> = {};
    const sourceCount: Record<string, number> = {};
    const barangayCount: Record<string, number> = {};
    const dayCount: Record<string, number> = {};

    const TARGETS: Record<string, number> = { critical: 2, high: 8, medium: 24, low: 72 };
    let resolved = 0, breached = 0;

    for (const inc of incidents) {
      catCount[inc.category] = (catCount[inc.category] || 0) + 1;
      sevCount[inc.severity] = (sevCount[inc.severity] || 0) + 1;
      statusCount[inc.status] = (statusCount[inc.status] || 0) + 1;
      sourceCount[inc.source] = (sourceCount[inc.source] || 0) + 1;
      const bName = (inc as any).barangays?.name ?? "Unknown";
      barangayCount[bName] = (barangayCount[bName] || 0) + 1;
      const day = inc.created_at.substring(0, 10);
      dayCount[day] = (dayCount[day] || 0) + 1;

      // SLA
      if (["resolved","closed"].includes(inc.status)) {
        resolved++;
        const elapsedH = (new Date(inc.updated_at).getTime() - new Date(inc.created_at).getTime()) / 3600000;
        if (elapsedH > TARGETS[inc.severity]) breached++;
      }
    }

    setByCategory(Object.entries(catCount).map(([name, value]) => ({ name: `${CATEGORY_EMOJI[name] || ""} ${name}`, value })).sort((a, b) => b.value - a.value));
    setBySeverity(Object.entries(sevCount).map(([name, value]) => ({ name, value })));
    setByStatus(Object.entries(statusCount).map(([name, value]) => ({ name: name.replace(/_/g, " "), value })));
    setBySource(Object.entries(sourceCount).map(([name, value]) => ({ name: name.replace(/_/g, " "), value })));
    setByBarangay(Object.entries(barangayCount).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10));
    setSlaStats({ total: incidents.length, resolved, breached });

    // Last 30 days
    const days: { date: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().substring(0, 10);
      days.push({ date: key.substring(5), count: dayCount[key] || 0 });
    }
    setByDay(days);
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-muted-foreground">
        Loading analytics...
      </div>
    );
  }

  const total = byCategory.reduce((a, b) => a + b.value, 0);
  const slaRate = slaStats.resolved > 0 ? Math.round(((slaStats.resolved - slaStats.breached) / slaStats.resolved) * 100) : 0;

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Analytics & Reports</h1>
        <p className="text-sm text-muted-foreground">Municipality-wide incident statistics</p>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KPICard label="Total Incidents" value={total} />
        <KPICard label="Resolved" value={slaStats.resolved} />
        <KPICard label="SLA Compliance" value={`${slaRate}%`} highlight={slaRate >= 80} />
        <KPICard label="SLA Breached" value={slaStats.breached} red={slaStats.breached > 0} />
      </div>

      {/* Reports over time */}
      <div className="mb-6 rounded-lg border bg-card p-5">
        <h2 className="mb-4 font-semibold text-foreground">Reports — Last 30 Days</h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={byDay}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={4} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" fill="hsl(var(--primary))" radius={[2,2,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* By Category */}
        <div className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 font-semibold text-foreground">By Category</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byCategory} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={130} />
              <Tooltip />
              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0,2,2,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By Status */}
        <div className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 font-semibold text-foreground">By Status</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={byStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                {byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* By Barangay */}
        <div className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 font-semibold text-foreground">Top Barangays by Reports</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byBarangay} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={130} />
              <Tooltip />
              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0,2,2,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By Severity + Source */}
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-4 font-semibold text-foreground">By Severity</h2>
            <div className="space-y-2">
              {bySeverity.map((s) => {
                const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
                const col = { critical: "bg-red-500", high: "bg-orange-500", medium: "bg-yellow-500", low: "bg-green-500" }[s.name] || "bg-primary";
                return (
                  <div key={s.name} className="flex items-center gap-3">
                    <div className="w-20 text-sm capitalize text-muted-foreground">{s.name}</div>
                    <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${col} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="w-8 text-right text-xs font-medium text-foreground">{s.value}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-lg border bg-card p-5">
            <h2 className="mb-3 font-semibold text-foreground">By Source</h2>
            <div className="space-y-2">
              {bySource.map((s) => {
                const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
                return (
                  <div key={s.name} className="flex items-center justify-between text-sm">
                    <span className="capitalize text-muted-foreground">{s.name}</span>
                    <span className="font-medium text-foreground">{s.value} ({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KPICard({ label, value, highlight, red }: { label: string; value: string | number; highlight?: boolean; red?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className={`text-2xl font-bold ${red ? "text-destructive" : highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
