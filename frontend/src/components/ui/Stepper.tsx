import { Minus, Plus } from 'lucide-react';

interface StepperProps {
  label: string;
  subtitle?: string;
  value: number;
  min: number;
  max?: number;
  onChange: (value: number) => void;
}

export default function Stepper({
  label,
  subtitle,
  value,
  min,
  max = 20,
  onChange,
}: StepperProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <span className="block text-xs font-bold text-slate-700">{label}</span>
        {subtitle && (
          <span className="mt-0.5 block text-[11px] text-slate-400">{subtitle}</span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
          className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-teal hover:text-teal active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-200 disabled:hover:text-slate-600"
        >
          <Minus size={13} />
        </button>

        <span
          aria-live="polite"
          className="w-6 text-center text-sm font-extrabold tabular-nums text-navy"
        >
          {value}
        </span>

        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
          className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-teal hover:text-teal active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-200 disabled:hover:text-slate-600"
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}