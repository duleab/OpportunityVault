import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface TopBarProps {
  onMenuClick?: () => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  if (name) return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
  if (email) return email[0].toUpperCase();
  return 'U';
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/opportunities?search=${encodeURIComponent(q)}` : '/opportunities');
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const displayName = user?.name ?? user?.email?.split('@')[0] ?? 'Account';

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-[var(--ov-border)] bg-[var(--ov-surface)] px-4 lg:px-6">
      {/* Mobile drawer trigger */}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-[var(--ov-text-muted)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)] md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Mobile brand */}
      <Link to="/dashboard" className="flex items-center gap-2 md:hidden hover:no-underline">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--ov-navy)] text-white text-xs font-bold">
          OV
        </div>
        <span className="text-sm font-semibold text-[var(--ov-navy)]">OpportunityVault</span>
      </Link>

      {/* Global search */}
      <form onSubmit={handleSearchSubmit} className="hidden sm:block flex-1 max-w-md" role="search">
        <label htmlFor="topbar-search" className="sr-only">
          Search opportunities
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ov-text-dim)]"
            aria-hidden="true"
          />
          <input
            id="topbar-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search opportunities, institutions, or countries…"
            className="w-full rounded-md border border-[var(--ov-border)] bg-[var(--ov-bg)] py-1.5 pl-9 pr-3 text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-dim)] focus:border-[var(--ov-primary)] focus:bg-[var(--ov-surface)] focus:outline-none"
          />
        </div>
      </form>

      {/* Right actions */}
      <div className="ml-auto flex items-center gap-2">
        <Link
          to="/analyze"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--ov-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ov-primary-hover)] hover:no-underline transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>AI Analyzer</span>
        </Link>

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-transparent text-[var(--ov-text-muted)] hover:border-[var(--ov-border)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)] transition-colors"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>

        {/* Account menu */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-[var(--ov-border)] bg-[var(--ov-surface)] px-2.5 py-1 text-left hover:bg-[var(--ov-bg)] transition-colors"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--ov-navy)] text-white text-[10px] font-semibold">
              {getInitials(user?.name, user?.email)}
            </span>
            <span className="hidden md:block text-xs font-medium text-[var(--ov-navy)] max-w-[120px] truncate">
              {displayName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--ov-text-muted)]" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Account options"
              className="absolute right-0 mt-1.5 w-56 rounded-lg border border-[var(--ov-border)] bg-[var(--ov-surface)] py-1.5 shadow-lg z-40"
            >
              <div className="border-b border-[var(--ov-border)] px-3.5 py-2">
                <p className="text-xs font-semibold text-[var(--ov-navy)] truncate">{displayName}</p>
                <p className="text-[11px] text-[var(--ov-text-muted)] truncate">{user?.email ?? ''}</p>
              </div>
              <Link
                to="/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 text-xs text-[var(--ov-text)] hover:bg-[var(--ov-bg)] hover:no-underline"
              >
                <GraduationCap className="h-3.5 w-3.5 text-[var(--ov-text-muted)]" aria-hidden="true" />
                Academic Profile
              </Link>
              <Link
                to="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 text-xs text-[var(--ov-text)] hover:bg-[var(--ov-bg)] hover:no-underline"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--ov-text-muted)]" aria-hidden="true" />
                Settings
              </Link>
              <div className="my-1 border-t border-[var(--ov-border)]" />
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[var(--ov-danger)] hover:bg-[#FEF2F2]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
