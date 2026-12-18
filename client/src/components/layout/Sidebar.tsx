import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { NAV_ITEMS, isNavItemActive } from './navigation';

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobile?: boolean;
  onCloseMobile?: () => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  if (name) return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
  if (email) return email[0].toUpperCase();
  return 'U';
}

const SECTION_TITLES: { key: 'core' | 'workspace' | 'account'; label: string }[] = [
  { key: 'core', label: 'Pipeline' },
  { key: 'workspace', label: 'Preparation' },
  { key: 'account', label: 'Preferences' },
];

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  mobile = false,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);

  const handleLogout = async () => {
    await logout();
    onCloseMobile?.();
    navigate('/login');
  };

  return (
    <aside
      aria-label={mobile ? 'Mobile navigation' : 'Primary navigation'}
      className={`flex h-full flex-col bg-[var(--ov-surface)] border-r border-[var(--ov-border)] transition-[width] duration-150 ${
        mobile ? 'w-72' : collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between gap-2 border-b border-[var(--ov-border)] px-3.5">
        <Link
          to="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 min-w-0 hover:no-underline"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--ov-navy)] text-white text-xs font-bold tracking-tight">
            OV
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[var(--ov-navy)]">
                OpportunityVault
              </span>
              <span className="block text-[11px] text-[var(--ov-text-muted)] leading-none">
                Workspace
              </span>
            </div>
          )}
        </Link>

        {mobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded p-2 text-[var(--ov-text-muted)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="rounded p-1.5 text-[var(--ov-text-muted)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {/* Navigation sections */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {SECTION_TITLES.map((section) => {
          const items = NAV_ITEMS.filter((item) => item.section === section.key);
          return (
            <div key={section.key}>
              {(!collapsed || mobile) && (
                <p className="label px-2.5 pb-1.5">{section.label}</p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(location.pathname, item);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onCloseMobile}
                        aria-current={active ? 'page' : undefined}
                        title={collapsed && !mobile ? item.label : undefined}
                        className={`sidebar-link ${active ? 'active' : ''} ${
                          collapsed && !mobile ? 'justify-center px-2' : ''
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {(!collapsed || mobile) && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="border-t border-[var(--ov-border)] p-2.5">
        <div
          className={`flex items-center gap-2.5 rounded-md px-2 py-2 ${
            collapsed && !mobile ? 'justify-center' : ''
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ov-navy)] text-white text-xs font-semibold">
            {getInitials(user?.name, user?.email)}
          </div>
          {(!collapsed || mobile) && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[var(--ov-navy)] truncate">
                  {user?.name ?? user?.email?.split('@')[0] ?? 'User'}
                </p>
                <p className="text-[11px] text-[var(--ov-text-muted)] truncate">
                  {user?.email ?? ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded p-2 text-[var(--ov-text-muted)] hover:bg-[#FEF2F2] hover:text-[var(--ov-danger)] transition-colors"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
