import { useState } from 'react';
import {
  LayoutDashboard,
  Search,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Bell,
  Menu,
  X,
  Flame,
  User,
  LogIn,
  MessageSquareHeart,
} from 'lucide-react';

export default function Navbar({
  view,
  setView,
  user,
  onOpenAuth,
  onOpenFeedback,
  alertsCount,
  onOpenLost,
  onOpenFound,
  search,
  setSearch,
  onSearchSubmit,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'feed', label: 'Live Feed', icon: LayoutDashboard, onClick: () => setView('feed') },
    { id: 'map', label: 'Campus Heatmap', icon: Flame, onClick: () => setView('map') },
    { id: 'profile', label: 'My Profile', icon: User, onClick: () => (user ? setView('profile') : onOpenAuth()) },
    { id: 'post-lost', label: 'Report Lost', icon: AlertCircle, onClick: onOpenLost },
    { id: 'post-found', label: 'Report Found', icon: CheckCircle2, onClick: onOpenFound },
    { id: 'feedback', label: 'Send Feedback', icon: MessageSquareHeart, onClick: onOpenFeedback },
    { id: 'admin', label: 'Admin Panel', icon: ShieldCheck, onClick: () => setView('admin'), badge: alertsCount },
  ];

  const SidebarBody = ({ isMobile = false }) => (
    <div className="flex h-full flex-col justify-between p-4 text-white">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              setView('feed');
              if (isMobile) setMobileOpen(false);
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#C6402C] shadow-md">
              <Sparkles className="h-5 w-5" />
            </div>
            {(!collapsed || isMobile) && (
              <div>
                <p className="text-base font-bold leading-tight tracking-tight">FindIt</p>
                <p className="text-[11px] text-white/70">Campus Lost &amp; Found</p>
              </div>
            )}
          </button>

          {!isMobile ? (
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          ) : (
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-white/10 p-1.5 text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Search Input */}
        {(!collapsed || isMobile) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit?.();
              if (isMobile) setMobileOpen(false);
            }}
            className="relative"
          >
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-white/60" />
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/10 py-2 pl-9 pr-3 text-xs text-white placeholder-white/60 focus:border-white/40 focus:outline-none"
            />
          </form>
        )}

        {/* Navigation */}
        <div className="space-y-1">
          {(!collapsed || isMobile) && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-white/50">
              Workspace
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  item.onClick();
                  if (isMobile) setMobileOpen(false);
                }}
                title={item.label}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? 'bg-white font-semibold text-[#1E1917] shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || isMobile) && <span>{item.label}</span>}
                </div>
                {item.badge > 0 && (!collapsed || isMobile) && (
                  <span className="rounded-full bg-[#EA6248] px-2 py-0.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Student Profile / Login */}
      <div className="border-t border-white/15 pt-4">
        {user ? (
          <button
            onClick={() => {
              setView('profile');
              if (isMobile) setMobileOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-white/10"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#C6402C]">
              {user.name?.[0]?.toUpperCase() || 'S'}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-white/70">{user.roll_no}</p>
              </div>
            )}
          </button>
        ) : (
          <button
            onClick={() => {
              onOpenAuth();
              if (isMobile) setMobileOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
          >
            <LogIn className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>Student Login / Sign Up</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 lg:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="glass-sidebar flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-white"
        >
          <Menu className="h-4 w-4" />
          FindIt
        </button>
        <div className="flex gap-2">
          <button
            onClick={onOpenLost}
            className="rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#1E1917] shadow-sm backdrop-blur"
          >
            + Lost
          </button>
          <button
            onClick={onOpenFound}
            className="coral-gradient rounded-full px-3 py-1.5 text-xs font-semibold text-white"
          >
            + Found
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="glass-sidebar h-full w-68 rounded-r-3xl">
            <SidebarBody isMobile />
          </div>
          <div className="flex-1 bg-black/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Desktop Left Glassy Sidebar */}
      <aside
        className={`glass-sidebar sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 rounded-3xl transition-all duration-300 lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <SidebarBody />
      </aside>
    </>
  );
}
