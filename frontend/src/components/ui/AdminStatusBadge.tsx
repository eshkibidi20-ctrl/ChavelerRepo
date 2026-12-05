const styles: Record<string, { pill: string; dot: string }> = {
  Confirmed: {
    pill: 'border-teal/20 bg-teal/10 text-teal',
    dot: 'bg-teal',
  },
  'Pending Payment': {
    pill: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  'Payment Submitted': {
    pill: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Needs Review': {
    pill: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  'Cancellation Requested': {
    pill: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  'Date Change Requested': {
    pill: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  Cancelled: {
    pill: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  Completed: {
    pill: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  Published: {
    pill: 'border-teal/20 bg-teal/10 text-teal',
    dot: 'bg-teal',
  },
  Draft: {
    pill: 'border-slate-200 bg-slate-100 text-slate-500',
    dot: 'bg-slate-400',
  },
  New: {
    pill: 'border-coral/25 bg-coral/10 text-coral',
    dot: 'bg-coral',
  },
  'In Progress': {
    pill: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  'Documents Reviewing': {
    pill: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Lodged at Embassy': {
    pill: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Approved: {
    pill: 'border-teal/20 bg-teal/10 text-teal',
    dot: 'bg-teal',
  },
  Active: {
    pill: 'border-teal/20 bg-teal/10 text-teal',
    dot: 'bg-teal',
  },
  Invited: {
    pill: 'border-slate-200 bg-slate-100 text-slate-500',
    dot: 'bg-slate-400',
  },
};

export default function AdminStatusBadge({ value }: { value: string }) {
  const tone = styles[value] ?? {
    pill: 'border-slate-200 bg-slate-100 text-slate-500',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${tone.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      {value}
    </span>
  );
}