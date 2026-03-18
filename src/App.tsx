import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import DashboardLayout from "@/components/dashboard/DashboardLayout";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import FreeReportPage from "./pages/free/FreeReportPage";
import FreeStatusPage from "./pages/free/FreeStatusPage";
import FreeHelpPage from "./pages/free/FreeHelpPage";
import OnlineReportPage from "./pages/online/OnlineReportPage";
import IncidentQueuePage from "./pages/dashboard/IncidentQueuePage";
import IncidentDetailPage from "./pages/dashboard/IncidentDetailPage";
import SMSQueuePage from "./pages/dashboard/SMSQueuePage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import SettingsPage from "./pages/dashboard/SettingsPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Free Mode — ultra-lightweight, zero-rated */}
            <Route path="/free/report" element={<FreeReportPage />} />
            <Route path="/free/status" element={<FreeStatusPage />} />
            <Route path="/free/help" element={<FreeHelpPage />} />

            {/* Online Mode — full features with image upload */}
            <Route path="/report" element={<OnlineReportPage />} />

            {/* Staff Dashboard — protected */}
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <DashboardLayout><IncidentQueuePage /></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/dashboard/incident/:id" element={
              <ProtectedRoute>
                <DashboardLayout><IncidentDetailPage /></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/dashboard/sms-queue" element={
              <ProtectedRoute allowedRoles={["super_admin", "admin", "staff"]}>
                <DashboardLayout><SMSQueuePage /></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/dashboard/analytics" element={
              <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
                <DashboardLayout><AnalyticsPage /></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/dashboard/settings" element={
              <ProtectedRoute allowedRoles={["super_admin", "admin"]}>
                <DashboardLayout><SettingsPage /></DashboardLayout>
              </ProtectedRoute>
            } />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
