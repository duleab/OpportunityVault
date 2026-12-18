import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'blue' | 'green' | 'red' | 'yellow' | 'purple' | 'gray';
}

const variantClasses: Record<string, string> = {
  default: 'bg-[var(--ov-bg)] text-[var(--ov-text)] border border-[var(--ov-border)]',
  blue:    'bg-[var(--ov-primary-soft)] text-[var(--ov-primary)] border border-[#BFDBFE]',
  green:   'bg-[var(--ov-teal-soft)] text-[var(--ov-teal)] border border-[#99F6E4]',
  red:     'bg-[#FEF2F2] text-[var(--ov-danger)] border border-[#FECACA]',
  yellow:  'bg-[#FFFBEB] text-[var(--ov-warning)] border border-[#FDE68A]',
  purple:  'bg-[var(--ov-bg)] text-[var(--ov-navy)] border border-[var(--ov-border)]',
  gray:    'bg-[var(--ov-bg)] text-[var(--ov-text-muted)] border border-[var(--ov-border)]',
};

export function Badge({ children, className = '', variant = 'default' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
