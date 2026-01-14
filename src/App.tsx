import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { EmployeeSessionProvider } from "@/hooks/useEmployeeSession";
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
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/employees" element={<Employees />} />
      <Route path="/materials" element={<Materials />} />
      <Route path="/sites" element={<Sites />} />
      <Route path="/inventory" element={<Inventory />} />
      <Route path="/inward" element={<Inward />} />
      <Route path="/outward" element={<Outward />} />
      <Route path="/returns" element={<Returns />} />
      <Route path="/history" element={<History />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/material-requests" element={<MaterialRequests />} />
      <Route path="/material-requests/new" element={<MaterialRequestForm />} />
      <Route path="/material-requests/:id" element={<MaterialRequestDetail />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <EmployeeSessionProvider>
          <AppRoutes />
        </EmployeeSessionProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
