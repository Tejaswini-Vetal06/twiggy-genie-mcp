import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#D96B1B] text-white shadow-[0_6px_18px_rgba(217,107,27,0.26)] hover:bg-[#B85612] active:scale-[0.98]',
  secondary:
    'bg-[#FCE7CF] text-[#9A420A] border border-[#E8C298] hover:bg-[#F7D7B5] active:scale-[0.98]',
  outline:
    'bg-[#FFFBF5] text-[#2C1A10] border border-[#DFC4A6] hover:border-[#D96B1B] hover:text-[#B85612] active:scale-[0.98]',
  ghost: 'bg-transparent text-[#6F5442] hover:bg-[#F5E8D6] hover:text-[#2C1A10]',
  danger: 'bg-[#FDE8E6] text-[#9C2921] border border-[#F5B7B1] hover:bg-[#FAD2CE] active:scale-[0.98]',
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
