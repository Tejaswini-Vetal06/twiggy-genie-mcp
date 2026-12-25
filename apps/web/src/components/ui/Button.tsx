import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#FF6B2C] text-white shadow-[0_6px_18px_rgba(255,107,44,0.24)] hover:bg-[#E85A1B] active:scale-[0.98]',
  secondary:
    'bg-[#FFF1E8] text-[#FF6B2C] border border-[#FFD2B8] hover:bg-[#FFE3D0] active:scale-[0.98]',
  outline:
    'bg-white text-[#242424] border border-[#E8D8CC] hover:border-[#FF6B2C] hover:text-[#FF6B2C] active:scale-[0.98]',
  ghost: 'bg-transparent text-[#777777] hover:bg-[#FFF1E8] hover:text-[#242424]',
  danger: 'bg-[#FDEEEE] text-[#E5484D] border border-[#F7C9CB] hover:bg-[#FADADC] active:scale-[0.98]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-xl gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-6 text-sm rounded-2xl gap-2',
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
