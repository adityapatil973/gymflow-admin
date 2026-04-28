import { NavLink, useLocation } from "react-router-dom";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { LayoutDashboard, Users, Dumbbell, CreditCard, UserCog, CalendarCheck, Bell, ShieldCheck, Dumbbell as Logo } from "lucide-react";
import { useRole } from "@/hooks/useRole";

const baseItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, end: true },
  { title: "Members", url: "/members", icon: Users },
  { title: "Plans", url: "/plans", icon: Dumbbell },
  { title: "Trainers", url: "/trainers", icon: UserCog },
  { title: "Payments", url: "/payments", icon: CreditCard },
  { title: "Attendance", url: "/attendance", icon: CalendarCheck },
  { title: "Notifications", url: "/notifications", icon: Bell },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const { isAdmin } = useRole();
  const items = isAdmin ? [...baseItems, { title: "Roles", url: "/roles", icon: ShieldCheck }] : baseItems;

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarContent className="bg-sidebar">
        <div className="px-4 py-5 flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow shrink-0">
            <Logo className="h-5 w-5 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div>
              <div className="font-display font-bold text-base text-sidebar-foreground leading-none">IronDesk</div>
              <div className="text-[10px] text-sidebar-foreground/60 uppercase tracking-widest mt-0.5">Gym Admin</div>
            </div>
          )}
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = item.end ? location.pathname === item.url : location.pathname.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={active}>
                      <NavLink to={item.url} end={item.end} className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? "bg-sidebar-accent text-sidebar-primary font-semibold"
                            : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                        }`
                      }>
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
