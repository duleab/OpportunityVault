import { useState, useEffect, useRef } from 'react';
import { Outlet, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MOBILE_BAR_ROUTES, NAV_ITEMS, isNavItemActive } from './navigation';
import { useAuthStore } from '../../store/authStore';

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ov-bg)]">
      <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--ov-navy)] text-white font-bold text-sm">
          OV
        </div>
        <p className="text-sm text-[var(--ov-text-muted)]">Loading workspace…</p>
      </div>
    </div>
  );
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const refresh = useAuthStore((s) => s.refresh);
  const navigate = useNavigate();
  const location = useLocation();
  const didRefresh = useRef(false);

  useEffect(() => {
    if (didRefresh.current) return;
    didRefresh.current = true;
    void refresh().finally(() => setAuthReady(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'n') {
        e.preventDefault();
        navigate('/analyze');
      }
      if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigate, mobileOpen]);

  if (!authReady) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const mobileItems = MOBILE_BAR_ROUTES
    .map((route) => NAV_ITEMS.find((item) => item.to === route))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[var(--ov-bg)] text-[var(--ov-text)]">
      {/* Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-[var(--ov-navy)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-[#102A43]/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 shadow-xl">
            <Sidebar mobile onCloseMobile={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main id="main-content" className="flex-1 overflow-x-hidden px-4 py-5 pb-20 md:px-6 md:py-6 md:pb-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[var(--ov-border)] bg-[var(--ov-surface)] px-1 py-1 md:hidden"
      >
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(location.pathname, item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded px-2 py-1 text-[11px] font-medium hover:no-underline ${
                active ? 'text-[var(--ov-primary)] font-semibold' : 'text-[var(--ov-text-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="More navigation items"
          className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded px-2 py-1 text-[11px] font-medium text-[var(--ov-text-muted)]"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
