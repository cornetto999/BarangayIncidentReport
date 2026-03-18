import { Link } from "react-router-dom";
import { Shield, MessageSquare, Wifi, ArrowRight, Phone, Globe, Radio, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight text-foreground">BIRS</div>
              <div className="text-xs text-muted-foreground">Barangay Incident Reporting</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/report">Report Online</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/free/report">Free Mode</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/login">Staff Login</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="border-b bg-gradient-to-b from-primary/5 to-background py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
            </span>
            System Online — Municipality-Wide Coverage
          </div>
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Report. Track. Resolve.
          </h1>
          <p className="mb-8 text-lg text-muted-foreground">
            A municipality-wide incident reporting platform for all barangays. Submit reports for
            free via SMS, zero-rated web portal, or barangay Wi-Fi — no mobile load required.
          </p>
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button size="lg" asChild>
              <Link to="/report">
                Submit Report Online
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/free/status">Check Report Status</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Three Channels */}
      <section className="py-14">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-2 text-center text-2xl font-bold text-foreground">Three Ways to Report</h2>
          <p className="mb-10 text-center text-muted-foreground">No internet? No problem. Choose the channel that works for you.</p>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <ChannelCard
              icon={<ImageIcon className="h-6 w-6" />}
              title="Online Mode"
              badge="With photos"
              badgeColor="bg-purple-100 text-purple-800"
              description="Full-featured reporting with photo uploads, GPS tagging, and real-time status tracking. Requires internet."
              cta="Report Online"
              ctaLink="/report"
            />
            <ChannelCard
              icon={<Globe className="h-6 w-6" />}
              title="Free Web Portal"
              badge="Zero-rated"
              badgeColor="bg-green-100 text-green-800"
              description="Telco-whitelisted domain. No data consumed. Works on 2G. Text-only, ultra-lightweight — under 50KB."
              cta="Open Portal"
              ctaLink="/free/report"
            />
            <ChannelCard
              icon={<Phone className="h-6 w-6" />}
              title="SMS Fallback"
              badge="No data needed"
              badgeColor="bg-blue-100 text-blue-800"
              description={`Send SMS to the LGU number:\nREPORT FLOOD PUROK3 NEAR HALL Water blocking road`}
              cta="SMS Guide"
              ctaLink="/free/help"
            />
            <ChannelCard
              icon={<Wifi className="h-6 w-6" />}
              title="Barangay Wi-Fi"
              badge="Local hotspot"
              badgeColor="bg-orange-100 text-orange-800"
              description="Connect to your barangay's community Wi-Fi. No subscription needed. Router whitelists the portal domain."
              cta="Learn More"
              ctaLink="/free/help"
            />
          </div>
        </div>
      </section>

      {/* Status Workflow */}
      <section className="border-y bg-muted/30 py-14">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-8 text-center text-2xl font-bold text-foreground">Incident Status Workflow</h2>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            {["Submitted","Under Review","Verified","Assigned","In Progress","Resolved","Closed"].map((s, i, arr) => (
              <div key={s} className="flex items-center gap-2">
                <span className="rounded-full border bg-card px-3 py-1 font-medium text-foreground">{s}</span>
                {i < arr.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">or</span>
              <span className="rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 font-medium text-destructive">Rejected</span>
            </div>
          </div>
        </div>
      </section>

      {/* Category Grid */}
      <section className="py-14">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-8 text-center text-2xl font-bold text-foreground">Incident Categories</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Flood", emoji: "🌊" },
              { label: "Fire", emoji: "🔥" },
              { label: "Medical", emoji: "🚑" },
              { label: "Crime", emoji: "🚨" },
              { label: "Infrastructure", emoji: "🏗️" },
              { label: "Environmental", emoji: "🌿" },
              { label: "Utility", emoji: "⚡" },
              { label: "Other", emoji: "📋" },
            ].map((c) => (
              <div key={c.label} className="flex items-center gap-3 rounded-lg border bg-card p-3">
                <span className="text-2xl">{c.emoji}</span>
                <span className="text-sm font-medium text-foreground">{c.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Staff Login CTA */}
      <section className="border-t bg-primary py-12">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <Shield className="mx-auto mb-4 h-10 w-10 text-primary-foreground/80" />
          <h2 className="mb-3 text-2xl font-bold text-primary-foreground">Barangay Staff Portal</h2>
          <p className="mb-6 text-primary-foreground/80">
            Verify, assign, and resolve incidents. Access analytics, SMS queue, and staff management.
          </p>
          <Button variant="secondary" size="lg" asChild>
            <Link to="/login">Staff Login →</Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card py-6">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-muted-foreground">
          <p>Barangay Incident Reporting System (BIRS) · Municipality-Wide Coverage</p>
          <div className="mt-2 flex flex-wrap justify-center gap-4">
            <Link to="/report" className="hover:text-foreground hover:underline">Report Online</Link>
            <Link to="/free/report" className="hover:text-foreground hover:underline">Free Mode</Link>
            <Link to="/free/status" className="hover:text-foreground hover:underline">Check Status</Link>
            <Link to="/free/help" className="hover:text-foreground hover:underline">Help & Hotlines</Link>
            <Link to="/login" className="hover:text-foreground hover:underline">Staff Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ChannelCard({
  icon, title, badge, badgeColor, description, cta, ctaLink
}: {
  icon: React.ReactNode;
  title: string;
  badge: string;
  badgeColor: string;
  description: string;
  cta: string;
  ctaLink: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-start justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badgeColor}`}>{badge}</span>
      </div>
      <h3 className="mb-2 font-semibold text-foreground">{title}</h3>
      <p className="mb-4 whitespace-pre-line text-sm text-muted-foreground">{description}</p>
      <Link to={ctaLink} className="text-sm font-medium text-primary hover:underline">
        {cta} →
      </Link>
    </div>
  );
}
