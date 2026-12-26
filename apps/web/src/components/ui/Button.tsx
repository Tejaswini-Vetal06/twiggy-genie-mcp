import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#8CC63F] text-[#161616] shadow-[0_6px_16px_rgba(140,198,63,0.3)] hover:bg-[#76AD2E] hover:text-white active:scale-[0.98]',
  secondary:
    'bg-[#FFF4DF] text-[#925206] border border-[#F5CD7D] hover:bg-[#FDE1A9] active:scale-[0.98]',
  outline:
    'bg-white text-[#161616] border border-[#E2E5EA] hover:border-[#8CC63F] hover:text-[#3E6816] active:scale-[0.98]',
  ghost: 'bg-transparent text-[#5C636A] hover:bg-[#F2F4F6] hover:text-[#161616]',
  danger: 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] hover:bg-[#FEE2E2] active:scale-[0.98]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3.5 text-xs rounded-full gap-1.5',
  md: 'min-h-[42px] px-5 text-sm rounded-full gap-2',
  lg: 'min-h-[46px] px-6 text-sm rounded-full gap-2',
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
      className={`inline-flex items-center justify-center font-extrabold transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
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
