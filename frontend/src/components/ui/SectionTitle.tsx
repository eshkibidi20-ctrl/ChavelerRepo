import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SectionTitleProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: string;
  to?: string;
  onAction?: () => void;
}

export default function SectionTitle({
  eyebrow,
  title,
  subtitle,
  action,
  to = '/packages',
  onAction,
}: SectionTitleProps) {
  const actionClasses =
    'group inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs font-bold text-navy shadow-2xs transition hover:border-teal/40 hover:bg-teal/5 hover:text-teal active:scale-[0.98]';

  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <div className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
          <span className="h-px w-6 bg-teal" />
          <span>{eyebrow}</span>
        </div>

        <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
          {title}
        </h2>

        {subtitle && (
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {subtitle}
          </p>
        )}
      </div>

      {action &&
        (onAction ? (
          <button type="button" onClick={onAction} className={actionClasses}>
            <span>{action}</span>
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        ) : (
          <Link to={to} className={actionClasses}>
            <span>{action}</span>
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
    </div>
  );
}