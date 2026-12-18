import {
  LayoutDashboard,
  Sparkles,
  Compass,
  FolderKanban,
  CheckSquare,
  Calendar,
  GraduationCap,
  FileText,
  Bell,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  section: 'core' | 'workspace' | 'account';
  matchPrefixes?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard',     label: 'Dashboard',        shortLabel: 'Home',     icon: LayoutDashboard, section: 'core' },
  { to: '/analyze',       label: 'AI Analyzer',      shortLabel: 'Analyze',  icon: Sparkles,        section: 'core', matchPrefixes: ['/analyze', '/add'] },
  { to: '/opportunities', label: 'Opportunities',    shortLabel: 'Explore',  icon: Compass,         section: 'core' },
  { to: '/applications',  label: 'My Applications',  shortLabel: 'Apps',     icon: FolderKanban,    section: 'core' },
  { to: '/tasks',         label: 'Tasks',            shortLabel: 'Tasks',    icon: CheckSquare,     section: 'workspace' },
  { to: '/calendar',      label: 'Calendar',         shortLabel: 'Calendar', icon: Calendar,        section: 'workspace' },
  { to: '/profile',       label: 'Academic Profile', shortLabel: 'Profile',  icon: GraduationCap,   section: 'workspace' },
  { to: '/documents',     label: 'Documents',        shortLabel: 'Docs',     icon: FileText,        section: 'workspace' },
  { to: '/notifications', label: 'Notifications',    shortLabel: 'Alerts',   icon: Bell,            section: 'account' },
  { to: '/settings',      label: 'Settings',         shortLabel: 'Settings', icon: Settings,        section: 'account' },
];

export const MOBILE_BAR_ROUTES = ['/dashboard', '/analyze', '/applications', '/tasks'] as const;

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.to) return true;
  if (item.to !== '/dashboard' && pathname.startsWith(`${item.to}/`)) return true;
  if (item.matchPrefixes?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  return false;
}
