'use client';

import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

type Option = { value: string; label: ReactNode; disabled: boolean };
type BossSelectProps = Omit<
  ComponentProps<'select'>,
  'children' | 'onChange' | 'value' | 'defaultValue'
> & {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  /** Compatible with existing select handlers that read event.target.value. */
  onChange?: (event: { target: { value: string } }) => void;
};

/** Branded, keyboard accessible select built on the app's Base UI primitive. */
export function BossSelect({
  children,
  value,
  defaultValue,
  onChange,
  className,
  disabled,
  id,
  name,
  required,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: BossSelectProps) {
  const options: Option[] = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<ComponentProps<'option'>>(child) || child.type !== 'option') return [];
    return [
      {
        value: String(child.props.value ?? child.props.children ?? ''),
        label: child.props.children,
        disabled: Boolean(child.props.disabled),
      },
    ];
  });
  const placeholder = options.find((option) => option.value === '')?.label ?? 'Select an option';
  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <Select
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onChange?.({ target: { value: next == null ? '' : String(next) } })}
      disabled={disabled}
      name={name}
      required={required}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        className={cn(
          'flex h-11 min-w-36 max-w-full items-center justify-between rounded-lg border-slate-200 bg-white px-3 text-sm font-normal text-brand-navy shadow-sm transition-colors data-[size=default]:h-11 hover:border-slate-400 focus-visible:border-brand-blue focus-visible:ring-brand-blue/25 data-[popup-open]:border-brand-blue data-[popup-open]:ring-2 data-[popup-open]:ring-brand-blue/20 disabled:opacity-50',
          className,
        )}
      >
        <SelectValue placeholder={placeholder}>{selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent
        className="z-[60] max-h-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        alignItemWithTrigger={false}
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="min-h-10 rounded-lg px-3 py-2 text-sm text-brand-navy focus:bg-[#edf0ff] focus:text-brand-blue data-[selected]:font-semibold"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
