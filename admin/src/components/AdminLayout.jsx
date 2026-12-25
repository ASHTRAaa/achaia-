import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Briefcase,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { CAREERS_SITE_URL, MAIN_SITE_URL } from "../lib/supabaseClient";

const MAIN_NAV = [
  { to: "/", label: "Overview", icon: LayoutGrid, end: true },
  { to: "/experiences", label: "Experience Studio", icon: Sparkles },
  { to: "/jobs", label: "Job Roles", icon: Briefcase },
  { to: "/applications", label: "Applications", icon: Users },
  { to: "/blogs", label: "Blog Posts", icon: FileText },
];

const CONTENT_NAV = [{ to: "/media", label: "Media Library", icon: ImageIcon }];

export default function AdminLayout() {
  const { adminProfile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (adminProfile?.full_name || adminProfile?.email || "AL")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");

  const renderSidebarContent = (onNavigate) => (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand Row */}
        <div className="px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#141416] flex items-center justify-center p-1.5">
              <img src="/achaia.svg" alt="Achaia" className="w-full h-full object-contain" />
            </div>
            <div className="leading-tight">
              <span className="font-semibold text-[15px] tracking-tight text-[#141416] block">
                Achaia Console
              </span>
              <span className="text-[11px] text-[#71717A] block">Studio Admin</span>
            </div>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation"
              className="p-1.5 rounded-lg text-[#71717A] hover:text-[#141416] hover:bg-black/5 lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Main Menu */}
        <div className="px-3 mt-3 space-y-5">
          <div>
            <p className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8E8E93]">
              Main Menu
            </p>
            <nav className="space-y-0.5" aria-label="Primary admin navigation">
              {MAIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all ${
                        isActive
                          ? "bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-[#E6E6E9]"
                          : "text-[#52525B] hover:text-[#141416] hover:bg-black/[0.04] border border-transparent"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8E8E93]">
              Assets &amp; Live Sites
            </p>
            <nav className="space-y-0.5" aria-label="Content and site links">
              {CONTENT_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all ${
                        isActive
                          ? "bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-[#E6E6E9]"
                          : "text-[#52525B] hover:text-[#141416] hover:bg-black/[0.04] border border-transparent"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <a
                href={MAIN_SITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium text-[#52525B] hover:text-[#141416] hover:bg-black/[0.04] transition-colors"
              >
                <span>Main Website</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#8E8E93]" />
              </a>
              <a
                href={CAREERS_SITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium text-[#52525B] hover:text-[#141416] hover:bg-black/[0.04] transition-colors"
              >
                <span>Careers Site</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#8E8E93]" />
              </a>
            </nav>
          </div>
        </div>
      </div>

      {/* Bottom Profile Card */}
      <div className="p-3 border-t border-[#E6E6E9]/80">
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-[#E6E6E9]">
          <div className="w-8 h-8 rounded-full bg-[#141416] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials || "A"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#141416] truncate">
              {adminProfile?.full_name || "Admin"}
            </p>
            <p className="text-[11px] text-[#71717A] truncate capitalize">
              {adminProfile?.role || "admin"} · {adminProfile?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={signOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-[#71717A] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F4F2] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(undefined)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[260px] max-w-[85vw] bg-[#F4F4F2] h-full shadow-2xl border-r border-[#E6E6E9]">
            {renderSidebarContent(() => setSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Main White Panel Frame */}
      <div className="flex-1 min-w-0 p-2 sm:p-3 lg:py-3 lg:pr-3 lg:pl-0">
        <div className="min-h-[calc(100vh-1.5rem)] bg-white rounded-2xl border border-[#E6E6E9] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col">
          {/* Mobile Top Bar */}
          <div className="lg:hidden px-4 py-3 border-b border-[#EFEFF2] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
                className="p-2 -ml-2 rounded-lg text-[#141416] hover:bg-[#F4F4F5]"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="font-semibold text-sm text-[#141416]">Achaia Console</span>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="p-2 rounded-lg text-[#71717A] hover:text-rose-600"
            >
              <PanelLeftClose className="w-4 h-4 hidden" />
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <main className="flex-1 p-5 sm:p-7 lg:p-8 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

