import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { EmployeeSessionProvider } from "@/hooks/useEmployeeSession";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { UserRolesProvider } from "@/hooks/useUserRoles";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Materials from "./pages/Materials";
import Sites from "./pages/Sites";
import Inventory from "./pages/Inventory";
import Inward from "./pages/Inward";
import Outward from "./pages/Outward";
import Returns from "./pages/Returns";
import History from "./pages/History";
import Settings from "./pages/Settings";
import MaterialRequests from "./pages/MaterialRequests";
import MaterialRequestForm from "./pages/MaterialRequestForm";
import MaterialRequestDetail from "./pages/MaterialRequestDetail";
import ActivityLog from "./pages/ActivityLog";
import Analytics from "./pages/Analytics";
import PanelAssembly from "./pages/PanelAssembly";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import { canViewAnalytics } from "@/lib/analyticsAccess";

const queryClient = new QueryClient();

const FullscreenLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-8 w-8 rounded-full border-2 border-muted-foreground/20 border-t-primary animate-spin" />
  </div>
);

const RequireAuth = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullscreenLoader />;
  if (!user) return <Navigate to="/auth" replace state={{ from: location }} />;

  return <Outlet />;
};

const RequireAnalyticsAccess = () => {
  const { user } = useAuth();
  if (!canViewAnalytics(user?.email)) return <Navigate to="/" replace />;
  return <Outlet />;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route element={<RequireAnalyticsAccess />}>
            <Route path="/analytics" element={<Analytics />} />
          </Route>

          <Route path="/material-requests" element={<MaterialRequests />} />
          <Route path="/material-requests/new" element={<MaterialRequestForm />} />
          <Route path="/material-requests/:id" element={<MaterialRequestDetail />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/sites" element={<Sites />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inward" element={<Inward />} />
          <Route path="/outward" element={<Outward />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/panel-assembly" element={<PanelAssembly />} />
          <Route path="/history" element={<History />} />
          <Route path="/activity-log" element={<ActivityLog />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <UserRolesProvider>
          <BrowserRouter>
            <EmployeeSessionProvider>
              <AppRoutes />
            </EmployeeSessionProvider>
          </BrowserRouter>
        </UserRolesProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
