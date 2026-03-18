import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard, MessageSquare, BarChart3, Settings, LogOut,
  Shield, Bell, ChevronDown, Menu, X, ClipboardList, Users
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StaffRole = "super_admin" | "admin" | "staff" | "responder";

const NAV_ITEMS: Array<{
  href: string;
  icon: typeof LayoutDashboard;
  label: string;
  allowedRoles?: StaffRole[];
}> = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Incident Queue" },
  { href: "/dashboard/sms-queue", icon: MessageSquare, label: "SMS Queue", allowedRoles: ["super_admin", "admin", "staff"] },
  { href: "/dashboard/analytics", icon: BarChart3, label: "Analytics", allowedRoles: ["super_admin", "admin"] },
  { href: "/dashboard/settings", icon: Settings, label: "Settings", allowedRoles: ["super_admin", "admin"] },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, role, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  const roleLabel: Record<string, string> = {
    super_admin: "Super Admin",
    admin: "Admin",
    staff: "Staff",
    responder: "Responder",
  };

  return (
    <div className="flex min-h-screen bg-muted/20">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r bg-card transition-transform duration-200 lg:static lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Logo */}
        <div className="flex h-16 items-center gap-3 border-b px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <Shield className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">BIRS Dashboard</div>
            <div className="text-xs text-muted-foreground">Staff Portal</div>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4">
          <div className="space-y-1 px-3">
            {NAV_ITEMS.filter((item) => {
              if (!item.allowedRoles) return true;
              return role?.role && item.allowedRoles.includes(role.role);
            }).map((item) => {
              const active = location.pathname === item.href || (item.href !== "/dashboard" && location.pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Profile */}
        <div className="border-t p-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {profile?.full_name?.[0]?.toUpperCase() ?? "?"}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">{profile?.full_name ?? "Staff"}</div>
              <div className="text-xs text-muted-foreground">{role ? roleLabel[role.role] : "—"}</div>
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full gap-2" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <Link to="/free/report" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
            Free Portal ↗
          </Link>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
