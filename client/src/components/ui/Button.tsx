import { ButtonHTMLAttributes, forwardRef } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
}

const variants: Record<Variant, string> = {
  primary:   'bg-[var(--ov-primary)] text-white hover:bg-[var(--ov-primary-hover)] border border-[var(--ov-primary)] hover:border-[var(--ov-primary-hover)]',
  secondary: 'bg-[var(--ov-surface)] text-[var(--ov-text)] border border-[var(--ov-border)] hover:bg-[var(--ov-bg)] hover:border-[var(--ov-border-strong)]',
  ghost:     'bg-transparent text-[var(--ov-text-muted)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)] border border-transparent',
  danger:    'bg-[var(--ov-danger)] text-white hover:bg-[#991B1B] border border-[var(--ov-danger)]',
  outline:   'bg-[var(--ov-surface)] text-[var(--ov-primary)] border border-[var(--ov-primary)] hover:bg-[var(--ov-primary-soft)]',
};

const sizes = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md',
  md: 'min-h-[40px] px-4 py-2 text-sm font-medium rounded-md',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-md',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', type = 'button', className = '', children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ov-primary)] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
);
Button.displayName = 'Button';
