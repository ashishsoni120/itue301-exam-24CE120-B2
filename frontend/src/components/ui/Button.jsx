import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

const VARIANT_CLASSES = {
  primary:
    'bg-[#B44725] text-white border border-[#B44725] hover:bg-[#96391C] hover:border-[#96391C] disabled:bg-[#D8E0DB] disabled:border-[#D8E0DB] disabled:text-[#58645E]',
  secondary:
    'bg-white text-[#1F2925] border border-[#849089] hover:bg-[#E7ECE9] disabled:opacity-60',
  ghost:
    'bg-transparent text-[#1F2925] border border-transparent hover:bg-[#E7ECE9] disabled:opacity-50',
  danger:
    'bg-[#FCE9E6] text-[#A0322A] border border-[#D9A7A2] hover:bg-[#F7D7D2] disabled:opacity-60',
  dangerSolid:
    'bg-[#A0322A] text-white border border-[#A0322A] hover:bg-[#872821] disabled:opacity-60',
};

const SIZE_CLASSES = {
  default: 'min-h-[44px] px-4 py-2 text-sm',
  sm: 'min-h-[44px] px-3 py-1.5 text-sm',
};

export const Button = forwardRef(function Button(
  { className, variant = 'primary', size = 'default', asChild = false, type = 'button', ...props },
  ref
) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      className={cn(
        'sp-btn inline-flex items-center justify-center gap-2 rounded-[8px] font-medium cursor-pointer select-none whitespace-nowrap disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.default,
        className
      )}
      {...props}
    />
  );
});
