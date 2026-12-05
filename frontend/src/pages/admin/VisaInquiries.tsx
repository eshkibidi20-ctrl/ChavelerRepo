import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  Mail,
  Search,
  X,
} from 'lucide-react';
import { getAdminVisaInquiries, updateAdminVisaInquiry } from '@/services/adminService';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { escapeCsvCell } from '@/utils/format';
import type { AdminVisaInquiry } from '@/admin/types';
import AdminStatusBadge from '@/components/ui/AdminStatusBadge';

const VISA_STATUSES: AdminVisaInquiry['status'][] = [
  'New',
  'In Progress',
  'Documents Reviewing',
  'Lodged at Embassy',
  'Approved',
  'Completed',
];

export default function AdminVisaInquiries() {
  const [items, setItems] = useState<AdminVisaInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Normal'>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [savedFieldNote, setSavedFieldNote] = useState<string | null>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    void getAdminVisaInquiries()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load visa inquiries.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedInquiry = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  useDialogA11y(Boolean(selectedInquiry), () => setSelectedId(null), drawerRef);

  useEffect(() => {
    setSavedFieldNote(null);
    setMutationError(null);
  }, [selectedId]);

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (status === 'All statuses' || item.status === status) &&
          (priorityFilter === 'All' || item.priority === priorityFilter) &&
          `${item.traveler} ${item.email} ${item.country} ${item.purpose}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status, priorityFilter],
  );

  const openCount = useMemo(
    () => items.filter((i) => i.status !== 'Completed').length,
    [items],
  );

  const updateInquiry = async (
    id: string,
    patch: Partial<Pick<AdminVisaInquiry, 'status' | 'priority' | 'assignedSpecialist' | 'internalNotes'
      | 'passportReceived' | 'bankCertificateReceived' | 'itrReceived' | 'photoReceived'>>,
  ) => {
    setMutationError(null);
    try {
      const updated = await updateAdminVisaInquiry(id, patch);
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Could not update this inquiry.');
    }
  };

  const handleDownloadQueue = () => {
    const headers = ['Traveler', 'Email', 'Country', 'Purpose', 'Submitted', 'Priority', 'Status'];
    const rows = filtered.map((i) => [
      escapeCsvCell(i.traveler),
      escapeCsvCell(i.email),
      escapeCsvCell(i.country),
      escapeCsvCell(i.purpose),
      escapeCsvCell(i.submittedAt),
      escapeCsvCell(i.priority),
      escapeCsvCell(i.status),
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chaveler-visa-queue-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            Client care
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy">Visa inquiries</h1>
          <p className="mt-2 text-sm text-slate-500">
            Triage requests, send tailored checklists, and track embassy submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadQueue}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-navy shadow-sm transition hover:border-teal hover:text-teal disabled:opacity-50"
        >
          <FileText size={15} /> Download CSV ({filtered.length})
        </button>
      </div>

      {/* SLA & Queue Health Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <Clock3 className="text-coral" size={19} />
          <div className="mt-5 font-display text-2xl font-extrabold text-navy">
            {items.filter((inquiry) => inquiry.status === 'New').length}
          </div>
          <div className="mt-1 text-xs text-slate-400">New inquiries</div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <CheckCircle2 className="text-teal" size={19} />
          <div className="mt-5 font-display text-2xl font-extrabold text-navy">
            {items.filter((inquiry) => inquiry.status === 'Completed').length}
          </div>
          <div className="mt-1 text-xs text-slate-400">Completed inquiries</div>
        </div>
        <div className="rounded-2xl bg-navy p-5 text-white shadow-sm">
          <div className="text-xs font-bold text-teal-200">Active queue</div>
          <div className="mt-5 flex items-center justify-between">
            <span className="font-display text-2xl font-extrabold">{openCount} open</span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-teal-200">
              {openCount > 0 ? 'Needs attention' : 'Clear'}
            </span>
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        {loadError && (
          <p role="alert" className="border-b border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {loadError}
          </p>
        )}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3.5 ring-1 ring-slate-200/60 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-teal">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search traveler, email, destination, or purpose..."
              className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="rounded-full p-1 text-slate-400 hover:text-navy"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | 'High' | 'Normal')}
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs font-bold text-navy outline-none focus:border-teal focus:bg-white"
            >
              <option value="All">All priorities</option>
              <option value="High">High priority</option>
              <option value="Normal">Normal priority</option>
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs font-bold text-navy outline-none focus:border-teal focus:bg-white"
            >
              <option>All statuses</option>
              {VISA_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="px-5 py-4">Traveler</th>
                <th className="px-5 py-4">Destination</th>
                <th className="px-5 py-4">Purpose</th>
                <th className="px-5 py-4">Submitted</th>
                <th className="px-5 py-4">Priority</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">
                    Loading visa inquiries...
                  </td>
                </tr>
              ) : filtered.length > 0 ? (
                filtered.map((item) => (
                  <tr
                    onClick={() => setSelectedId(item.id)}
                    className="cursor-pointer text-xs transition hover:bg-slate-50/90"
                    key={item.id}
                  >
                    <td className="px-5 py-4">
                      <div className="font-bold text-navy">{item.traveler}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{item.email}</div>
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-700">{item.country}</td>
                    <td className="px-5 py-4 text-slate-600">{item.purpose}</td>
                    <td className="px-5 py-4 text-slate-500">{item.submittedAt}</td>
                    <td className="px-5 py-4">
                      {item.priority === 'High' ? (
                        <span className="inline-flex items-center gap-1 font-extrabold text-coral">
                          <AlertCircle size={12} /> High
                        </span>
                      ) : (
                        <span className="font-medium text-slate-500">Normal</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <AdminStatusBadge value={item.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-teal transition hover:bg-teal/10"
                      >
                        Triage <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-xs text-slate-500">
                    No visa inquiries match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visa Inquiry Triage Drawer */}
      {selectedInquiry && (
        <div
          onClick={() => setSelectedId(null)}
          className="overlay-reveal fixed inset-0 z-50 bg-navy/40 backdrop-blur-sm"
        >
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Visa inquiry details"
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal">
                  {selectedInquiry.country} visa application
                </div>
                <h2 className="mt-1 font-display text-xl font-extrabold text-navy">
                  {selectedInquiry.traveler}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-navy"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {mutationError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {mutationError}
                </p>
              )}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Submitted
                  </span>
                  <span className="mt-1 block font-bold text-navy">
                    {selectedInquiry.submittedAt}
                  </span>
                </div>
                <AdminStatusBadge value={selectedInquiry.status} />
              </div>

              {/* Workflow Status Controls */}
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Stage progression
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {VISA_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateInquiry(selectedInquiry.id, { status: st })}
                      className={`rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition ${
                        selectedInquiry.status === st
                          ? 'border-teal bg-teal/10 text-teal'
                          : 'border-slate-200 text-slate-600 hover:border-navy hover:text-navy'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Document checklist
                  </h3>
                  {([
                    ['passportReceived', 'Passport'],
                    ['bankCertificateReceived', 'Bank certificate'],
                    ['itrReceived', 'ITR'],
                    ['photoReceived', 'Photo'],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input type="checkbox" checked={selectedInquiry[field] ?? false}
                        onChange={(event) => updateInquiry(selectedInquiry.id, { [field]: event.target.checked })}
                        className="h-4 w-4 accent-teal" />
                      {label} received
                    </label>
                  ))}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Case ownership &amp; notes
                    </h3>
                    {savedFieldNote && (
                      <span role="status" className="text-[11px] font-bold text-teal">
                        {savedFieldNote}
                      </span>
                    )}
                  </div>
                  <label className="block text-xs font-bold text-slate-600">
                    Assigned specialist
                    <input
                      key={`${selectedInquiry.id}-specialist`}
                      defaultValue={selectedInquiry.assignedSpecialist ?? ''}
                      onBlur={(event) => {
                        const next = event.target.value.trim();
                        if (next !== (selectedInquiry.assignedSpecialist ?? '').trim()) {
                          void updateInquiry(selectedInquiry.id, { assignedSpecialist: next }).then(() =>
                            setSavedFieldNote('Saved'),
                          );
                        }
                      }}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-navy outline-none focus:border-teal"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Internal case notes
                    <textarea
                      key={`${selectedInquiry.id}-notes`}
                      defaultValue={selectedInquiry.internalNotes ?? ''}
                      onBlur={(event) => {
                        const next = event.target.value;
                        if (next !== (selectedInquiry.internalNotes ?? '')) {
                          void updateInquiry(selectedInquiry.id, { internalNotes: next }).then(() =>
                            setSavedFieldNote('Saved'),
                          );
                        }
                      }}
                      rows={4}
                      maxLength={4000}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-navy outline-none focus:border-teal"
                    />
                  </label>
                </div>
              </div>

              {/* Priority Toggle */}
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Priority level
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(['Normal', 'High'] as const).map((prio) => (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => updateInquiry(selectedInquiry.id, { priority: prio })}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        selectedInquiry.priority === prio
                          ? prio === 'High'
                            ? 'border-coral bg-coral/10 text-coral'
                            : 'border-navy bg-navy text-white'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {prio} priority
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 p-5">
              <a
                href={`mailto:${selectedInquiry.email}?subject=Your%20${encodeURIComponent(selectedInquiry.country)}%20Visa%20Checklist%20-%20Chaveler`}
                onClick={() => {
                  if (selectedInquiry.status === 'New') {
                    updateInquiry(selectedInquiry.id, { status: 'In Progress' });
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-3 text-xs font-bold text-white shadow-md shadow-coral/20 transition hover:bg-orange-600"
              >
                <Mail size={14} /> Send {selectedInquiry.country} checklist
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}