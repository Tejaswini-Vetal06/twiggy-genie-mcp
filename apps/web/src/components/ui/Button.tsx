import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#EA580C] text-white shadow-[0_6px_18px_rgba(234,88,12,0.26)] hover:bg-[#C2410C] active:scale-[0.98]',
  secondary:
    'bg-[#FFEDD5] text-[#C2410C] border border-[#FED7AA] hover:bg-[#FED7AA] active:scale-[0.98]',
  outline:
    'bg-white text-[#0F172A] border border-[#CBD5E1] hover:border-[#EA580C] hover:text-[#EA580C] active:scale-[0.98]',
  ghost: 'bg-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]',
  danger: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FECACA] active:scale-[0.98]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 text-xs rounded-xl gap-1.5',
  md: 'min-h-[42px] px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-[46px] px-6 text-sm rounded-2xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-bold transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
