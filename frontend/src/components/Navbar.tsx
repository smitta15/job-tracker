import React from "react";
import { NavLink } from "react-router-dom";
import {
  BriefcaseBusiness,
  FileUser,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Bookmark,
  X,
} from "lucide-react";

interface NavbarProps {
  onLogout: () => void;
  userName: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
}

const navigationGroups = [
  {
    label: "Overview",
    items: [
      { to: "/", label: "Dashboard", Icon: LayoutDashboard, end: true },
      { to: "/jobs", label: "Find Jobs", Icon: Search },
      { to: "/saved", label: "Saved Jobs", Icon: Bookmark },
    ],
  },
  {
    label: "Career tools",
    items: [{ to: "/resume-studio", label: "Resume Studio", Icon: FileUser }],
  },
  {
    label: "My activity",
    items: [
      { to: "/applications", label: "My Applications", Icon: BriefcaseBusiness },
      { to: "/settings", label: "Settings", Icon: Settings },
    ],
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  onLogout,
  userName,
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onCloseMobile,
}) => (
  <>
    {mobileOpen && <button className="sidebar-backdrop" onClick={onCloseMobile} aria-label="Close navigation" />}
    <aside className={`studio-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "is-mobile-open" : ""}`}>
      <div className="sidebar-brand">
        <NavLink to="/" className="sidebar-brand-link" onClick={onCloseMobile}>
          <span className="sidebar-brand-mark"><BriefcaseBusiness size={19} /></span>
          {!collapsed && <span>JOBTRACKER</span>}
        </NavLink>
        {/*<button type="button" className="sidebar-toggle" onClick={onToggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>*/}
        <button className="sidebar-mobile-close" onClick={onCloseMobile} aria-label="Close navigation"><X size={18} /></button>
      </div>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigationGroups.map((group) => (
          <section className="sidebar-group" key={group.label}>
            {!collapsed && <p className="sidebar-group-label">{group.label}</p>}
            {group.items.map(({ to, label, Icon, ...linkProps }) => (
              <NavLink
                key={to}
                to={to}
                end={"end" in linkProps ? linkProps.end : false}
                className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
                title={collapsed ? label : undefined}
                onClick={onCloseMobile}
              >
                <Icon size={18} strokeWidth={1.8} />
                {!collapsed && <span>{label}</span>}
              </NavLink>
            ))}
          </section>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <span className="sidebar-avatar">{userName.trim().charAt(0).toUpperCase() || "J"}</span>
          {!collapsed && <span className="sidebar-user-name" title={userName}>{userName}</span>}
        </div>
      </div>
    </aside>
  </>
);
