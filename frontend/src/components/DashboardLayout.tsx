import React, { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { AuthUser, getJobTimeframeCounts } from "../api/client";
import { JobTimeframe, JobTimeframeCounts } from "../types";
import { Navbar } from "./Navbar";

interface DashboardLayoutProps {
  user: AuthUser;
  onLogout: () => void;
}

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/jobs": "Find Jobs",
  "/saved": "Saved Jobs",
  "/applications": "My Applications",
  "/resume-studio": "Resume Studio",
  "/settings": "Settings",
};

const JOB_TIMEFRAME_ITEMS: Array<{
  key: JobTimeframe | "all";
  label: string;
  hint: string;
}> = [
  { key: "today", label: "Today", hint: "Last 24 hours" },
  { key: "3d", label: "Past 3 days", hint: "Recent listings" },
  { key: "7d", label: "Past 7 days", hint: "This week" },
  { key: "14d", label: "Past 14 days", hint: "Last two weeks" },
  { key: "30d", label: "Past 30 days", hint: "This month" },
  { key: "all", label: "All jobs", hint: "Full archive" },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ user, onLogout }) => {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("jobtracker-sidebar-collapsed") === "true");
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("jobtracker-theme") === "dark" ? "dark" : "light"
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [timeframeCounts, setTimeframeCounts] = useState<JobTimeframeCounts | null>(null);
  const [loadingCounts, setLoadingCounts] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const routeTitle = location.pathname.startsWith("/jobs/") ? "Job details" : pageTitles[location.pathname] || "JobTracker";
  const activeTimeframe = location.pathname === "/jobs"
    ? new URLSearchParams(location.search).get("timeframe") || "all"
    : "";

  useEffect(() => {
    const updateTheme = () => setTheme(localStorage.getItem("jobtracker-theme") === "dark" ? "dark" : "light");
    window.addEventListener("jobtracker-theme-change", updateTheme);
    return () => window.removeEventListener("jobtracker-theme-change", updateTheme);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    let active = true;
    setLoadingCounts(true);
    void getJobTimeframeCounts()
      .then((counts) => {
        if (active) setTimeframeCounts(counts);
      })
      .catch(() => {
        // Keep previously cached counts if the request fails.
      })
      .finally(() => {
        if (active) setLoadingCounts(false);
      });
    return () => {
      active = false;
    };
  }, [profileOpen]);

  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      localStorage.setItem("jobtracker-sidebar-collapsed", String(!value));
      return !value;
    });
  };

  const selectJobTimeframe = (key: JobTimeframe | "all") => {
    setProfileOpen(false);
    const params = new URLSearchParams(location.pathname === "/jobs" ? location.search : "");
    if (key === "all") params.delete("timeframe");
    else params.set("timeframe", key);
    const query = params.toString();
    navigate(query ? `/jobs?${query}` : "/jobs");
  };

  const avatarInitial = user.name.trim().charAt(0).toUpperCase() || "J";

  return (
    <div className={`studio-app theme-${theme}${collapsed ? " sidebar-collapsed" : ""}`}>
      <Navbar
        onLogout={onLogout}
        userName={user.name}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapsed={toggleCollapsed}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="studio-main-column">
        <header className="studio-topbar">
          <div className="topbar-leading">
            <button type="button" className="mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <div className="topbar-breadcrumb">
              <span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{routeTitle}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <Link to="/jobs" className="topbar-search-link"><Search size={16} /><span>Find a role</span><kbd>/</kbd></Link>
            <Link to="/resume-studio" className="topbar-ai-link"><Sparkles size={16} /><span>Resume Studio</span></Link>
            <div className="topbar-profile-menu" ref={profileMenuRef}>
              <button
                type="button"
                className={`topbar-profile-trigger${profileOpen ? " is-open" : ""}`}
                onClick={() => setProfileOpen((open) => !open)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Open profile and jobs timeframe menu"
                title={user.name}
              >
                <span className="topbar-avatar">{avatarInitial}</span>
                <ChevronDown size={14} className="topbar-profile-chevron" />
              </button>

              {profileOpen && (
                <div className="profile-dropdown" role="menu" aria-label="Profile menu">
                  <div className="profile-dropdown-header">
                    <span className="profile-dropdown-avatar">{avatarInitial}</span>
                    <div className="profile-dropdown-identity">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                  </div>

                  <div className="profile-dropdown-section">
                    <div className="profile-dropdown-label">
                      <CalendarDays size={13} />
                      <span>Jobs by date posted</span>
                    </div>
                    <div className="profile-timeframe-list">
                      {JOB_TIMEFRAME_ITEMS.map(({ key, label, hint }) => {
                        const isSelected = activeTimeframe === key;
                        const count = timeframeCounts ? timeframeCounts[key] : null;
                        return (
                          <button
                            key={key}
                            type="button"
                            role="menuitem"
                            className={`profile-timeframe-item${isSelected ? " is-active" : ""}`}
                            onClick={() => selectJobTimeframe(key)}
                          >
                            <span className="profile-timeframe-copy">
                              <Clock3 size={14} />
                              <span>
                                <strong>{label}</strong>
                                <small>{hint}</small>
                              </span>
                            </span>
                            <span className="profile-timeframe-right">
                              {isSelected && <Check size={13} className="profile-timeframe-check" />}
                              <span className="profile-timeframe-count">
                                {loadingCounts && count === null ? "…" : count ?? 0}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="profile-dropdown-divider" />

                  <div className="profile-dropdown-links">
                    <Link to="/saved" role="menuitem" className="profile-dropdown-link" onClick={() => setProfileOpen(false)}>
                      <Bookmark size={14} />
                      <span>Saved Jobs</span>
                    </Link>
                    <Link to="/applications" role="menuitem" className="profile-dropdown-link" onClick={() => setProfileOpen(false)}>
                      <BriefcaseBusiness size={14} />
                      <span>My Applications</span>
                    </Link>
                    <Link to="/settings" role="menuitem" className="profile-dropdown-link" onClick={() => setProfileOpen(false)}>
                      <Settings size={14} />
                      <span>Settings</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-dropdown-link is-danger"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                    >
                      <LogOut size={14} />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="studio-content">
          <Outlet context={user} />
        </main>
        <footer className="studio-footer">JobTracker <span>·</span> Keep your next move in motion.</footer>
      </div>
    </div>
  );
};

export const useWorkspaceUser = (): AuthUser => {
  return useOutletContext<AuthUser>();
};
