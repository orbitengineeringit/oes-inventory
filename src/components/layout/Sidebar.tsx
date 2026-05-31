import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Users,
  Package,
  Building2,
  ArrowDownToLine,
  ArrowUpFromLine,
  RotateCcw,
  History,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  ClipboardList,
  FileText,
  Activity,
  BarChart3,
  Cpu
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import orbitLogo from '@/assets/orbit-logo.png';
import { canViewAnalytics } from '@/lib/analyticsAccess';

const allMenuItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/analytics', label: 'Analytics', icon: BarChart3, restricted: 'analytics' as const },
  { path: '/material-requests', label: 'Material Requests', icon: FileText },
  { path: '/employees', label: 'Employees', icon: Users },
  { path: '/materials', label: 'Materials', icon: Package },
  { path: '/sites', label: 'Sites', icon: Building2 },
  { path: '/inventory', label: 'Inventory List', icon: ClipboardList },
  { path: '/inward', label: 'Inward Entry', icon: ArrowDownToLine },
  { path: '/outward', label: 'Outward Entry', icon: ArrowUpFromLine },
  { path: '/returns', label: 'Returns', icon: RotateCcw },
  { path: '/panel-assembly', label: 'Panel Assembly', icon: Cpu },
  { path: '/history', label: 'History', icon: History },
  { path: '/activity-log', label: 'Activity Log', icon: Activity },
  { path: '/settings', label: 'Settings', icon: Settings },
];


const SidebarContent = ({ collapsed, onCollapse }: { collapsed: boolean; onCollapse?: () => void }) => {
  const { currentEmployee, logout } = useEmployeeSession();
  const { user, signOut } = useAuth();
  const menuItems = allMenuItems.filter(
    (item) => item.restricted !== 'analytics' || canViewAnalytics(user?.email)
  );


  const handleLogout = async () => {
    // Clear employee verification + sign out from app
    logout();
    await signOut();
  };

  return (
    <div className="flex flex-col h-full bg-card border-r border-border">
      {/* Header with Logo and Company Name */}
      <div className={cn(
        "flex items-center h-16 px-3 border-b border-border",
        collapsed ? "justify-center" : "justify-between"
      )}>
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <img src={orbitLogo} alt="Orbit Logo" className="h-10 w-10 object-contain flex-shrink-0" />
            <div className="min-w-0">
              <span className="font-bold text-sm leading-tight block truncate">Orbit Engineering</span>
              <span className="text-xs text-muted-foreground">Solutions</span>
            </div>
          </div>
        )}
        {collapsed && <img src={orbitLogo} alt="Orbit Logo" className="h-8 w-8 object-contain" />}
        {onCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex flex-shrink-0"
            onClick={onCollapse}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto no-scrollbar">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 relative group",
                isActive
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 font-bold"
                  : "text-muted-foreground hover:bg-primary/5 hover:text-primary hover:translate-x-1",
                collapsed && "justify-center px-2 hover:translate-x-0"
              )
            }
          >
            <item.icon className={cn("h-5 w-5 flex-shrink-0 transition-transform group-hover:scale-110")} />
            {!collapsed && <span className="text-sm truncate tracking-tight">{item.label}</span>}

            {/* Active Indicator */}
            {/* {isActive && !collapsed && (
              <div className="absolute right-2 h-1.5 w-1.5 rounded-full bg-primary-foreground/50" />
            )} */}
          </NavLink>
        ))}
      </nav>

      {/* User & Logout */}
      <div className="border-t border-border p-4 space-y-2">
        {!collapsed && user?.email && (
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        )}
        {!collapsed && currentEmployee && (
          <p className="text-xs text-muted-foreground truncate">
            Employee: {currentEmployee.name}
          </p>
        )}
        <Button
          variant="ghost"
          className={cn(
            "w-full text-muted-foreground hover:text-destructive hover:bg-destructive/10",
            collapsed ? "px-2" : "justify-start"
          )}
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ml-2">Logout</span>}
        </Button>
      </div>
    </div>
  );
};

export const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const location = useLocation();

  // Auto-close mobile sheet on route change
  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname]);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen sticky top-0 transition-all duration-300",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <SidebarContent collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)} />
      </aside>

      {/* Mobile Sidebar */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden fixed top-4 left-4 z-50"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-64">
          <SidebarContent collapsed={false} />
        </SheetContent>
      </Sheet>
    </>
  );
};
