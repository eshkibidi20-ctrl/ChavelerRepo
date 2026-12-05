import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  MapPin,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAdminPackage,
  deleteAdminPackage,
  getAdminPackages,
  toggleAdminPackageStatus,
  updateAdminPackage,
} from '@/services/adminService';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import type { AdminPackage, AdminPackageStatus, AdminPackageWrite } from '@/admin/types';
import AdminStatusBadge from '@/components/ui/AdminStatusBadge';
import ImageUploadField from '@/components/admin/ImageUploadField';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

const CATEGORIES = ['All', 'Domestic', 'International', 'Activities'] as const;

const CARD_GRADIENTS: Record<AdminPackage['category'], string> = {
  Domestic: 'from-teal-100 via-cyan-50 to-slate-100',
  International: 'from-indigo-100 via-sky-50 to-slate-100',
  Activities: 'from-orange-100 via-amber-50 to-rose-50',
};

export default function AdminPackages() {
  const [items, setItems] = useState<AdminPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AdminPackageStatus>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPackage | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [itineraryDrafts, setItineraryDrafts] = useState<Array<{ title: string; description: string }>>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyPackageId, setBusyPackageId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pricingSectionOpen, setPricingSectionOpen] = useState(true);
  const [itinerarySectionOpen, setItinerarySectionOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useDialogA11y(modalOpen, () => !saving && setModalOpen(false), modalRef);

  const notify = (message: string, isError = false) => setToast({ message, isError });

  useEffect(() => {
    let active = true;
    void getAdminPackages()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setToast({ message: 'Could not load packages. Please try again.', isError: true });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (category === 'All' || item.category === category) &&
          (statusFilter === 'All' || item.status === statusFilter) &&
          `${item.title} ${item.destination}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [items, query, category, statusFilter],
  );

  const hasActiveFilters =
    query.trim().length > 0 || category !== 'All' || statusFilter !== 'All';

  const publishedCount = items.filter((i) => i.status === 'Published').length;
  const draftCount = items.filter((i) => i.status === 'Draft').length;
  const totalBookings = items.reduce((sum, i) => sum + i.bookings, 0);

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
    setStatusFilter('All');
  };

  const openCreate = () => {
    setEditing(null);
    setItineraryDrafts([{ title: '', description: '' }]);
    setImageUrl('');
    setFormError(null);
    setPricingSectionOpen(true);
    setItinerarySectionOpen(false);
    setModalOpen(true);
  };

  const openEdit = (pkg: AdminPackage) => {
    setEditing(pkg);
    const itinerary = pkg.dayByDayItinerary?.length
      ? pkg.dayByDayItinerary.map(({ title, description }) => ({ title, description }))
      : (pkg.itinerary ?? []).map(({ title, activities }) => ({
          title,
          description: activities.join(', '),
        }));
    setItineraryDrafts(itinerary.length > 0 ? itinerary : [{ title: '', description: '' }]);
    setImageUrl(pkg.imageUrl ?? '');
    setFormError(null);
    setPricingSectionOpen(true);
    setItinerarySectionOpen(false);
    setModalOpen(true);
  };

  const toggleStatus = async (pkg: AdminPackage) => {
    const nextStatus: AdminPackageStatus = pkg.status === 'Published' ? 'Draft' : 'Published';
    setBusyPackageId(pkg.id);
    try {
      const updated = await toggleAdminPackageStatus(pkg.id, nextStatus);
      setItems((prev) => prev.map((item) => item.id === pkg.id ? updated : item));
      notify(nextStatus === 'Published'
        ? `"${pkg.title}" is now live on the storefront.`
        : `"${pkg.title}" moved to Drafts.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not change package status.', true);
    } finally {
      setBusyPackageId(null);
    }
  };

  const handleDelete = async (pkg: AdminPackage) => {
    setBusyPackageId(pkg.id);
    try {
      await deleteAdminPackage(pkg.id);
      setItems((prev) => prev.filter((item) => item.id !== pkg.id));
      setConfirmDeleteId(null);
      notify(`Removed "${pkg.title}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not delete package.', true);
    } finally {
      setBusyPackageId(null);
    }
  };

  const handleSavePackage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const form = new FormData(e.currentTarget);
    const price = Math.max(0, Number(form.get('price') ?? 0));
    const originalPrice = Number(form.get('originalPrice')
      ?? editing?.originalPrice ?? editing?.price ?? price);
    if (originalPrice < price) {
      setPricingSectionOpen(true);
      setFormError('Regular price must be greater than or equal to the promotional price.');
      return;
    }
    const payload: AdminPackageWrite = {
      title: String(form.get('title') ?? '').trim(),
      destination: String(form.get('destination') ?? '').trim(),
      category: String(form.get('category') ?? 'Domestic') as AdminPackage['category'],
      duration: String(form.get('duration') ?? '3D / 2N').trim(),
      price,
      status: String(form.get('status') ?? 'Published') as AdminPackageStatus,
      imageUrl,
      shortDescription: String(form.get('shortDescription') ?? '').trim(),
      originalPrice,
      discountPercent: originalPrice > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0,
      tag: editing?.tag,
      highlights: editing?.highlights,
      inclusions: String(form.get('inclusions') ?? editing?.inclusions?.join('\n') ?? '')
        .split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      exclusions: String(form.get('exclusions') ?? editing?.exclusions?.join('\n') ?? '')
        .split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      itinerary: editing?.itinerary,
      departureCity: String(form.get('departureCity') ?? 'Manila (MNL)').trim(),
      minPax: Number(form.get('minPax') ?? 1),
      maxSlotsPerDate: Number(form.get('maxSlotsPerDate') ?? 20),
      cutoffDaysBeforeTravel: Number(form.get('cutoffDaysBeforeTravel') ?? 3),
      dayByDayItinerary: itineraryDrafts
        .map((day, index) => ({
          dayNumber: index + 1,
          title: day.title.trim(),
          description: day.description.trim(),
        }))
        .filter((day) => day.title || day.description),
      cancellationPolicy: String(form.get('cancellationPolicy') ?? '').trim(),
      allowDepositOption: form.get('allowDepositOption') === 'on',
      depositPercent: Number(form.get('depositPercent') ?? 30),
    };

    setSaving(true);
    try {
      if (editing) {
        const updated = await updateAdminPackage(editing.id, payload);
        setItems((prev) => prev.map((pkg) => pkg.id === editing.id ? updated : pkg));
        notify(`Updated "${payload.title}".`);
      } else {
        const created = await createAdminPackage(payload);
        setItems((prev) => [created, ...prev]);
        notify(`Created "${payload.title}".`);
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save package.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            <span className="h-px w-5 bg-teal" />
            <span>Catalog</span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-navy">
            Tour packages
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Shape, price, and publish the trips your guests can discover.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl bg-coral px-4 py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600 active:scale-[0.98]"
        >
          <Plus size={15} /> Add package
        </button>
      </div>

      {/* Summary Stats */}
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal/10 text-teal">
              <Package size={18} />
            </span>
            <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[10px] font-extrabold text-teal">
              Live
            </span>
          </div>
          <div className="mt-4 font-display text-2xl font-extrabold text-navy">
            {loading ? '—' : publishedCount}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-400">Published packages</div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <Pencil size={18} />
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-500">
              Hidden
            </span>
          </div>
          <div className="mt-4 font-display text-2xl font-extrabold text-navy">
            {loading ? '—' : draftCount}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-400">Drafts in progress</div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-navy p-5 text-white shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-teal/20 blur-2xl"
          />
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-teal-300">
              <Sparkles size={18} />
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-300">
              All-time
            </span>
          </div>
          <div className="mt-4 font-display text-2xl font-extrabold">
            {loading ? '—' : totalBookings}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-300">Total catalog bookings</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3.5 ring-1 ring-slate-200/70 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-teal">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search packages or destinations..."
              className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="rounded-full p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-navy"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  category === cat
                    ? 'bg-navy text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-navy'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AdminPackageStatus)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-navy outline-none transition focus:border-teal focus:bg-white"
          >
            <option value="All">All statuses</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
          </select>
        </div>

        {!loading && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
            <span>
              Showing <strong className="font-bold text-navy">{filtered.length}</strong> of{' '}
              {items.length} packages
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-teal transition hover:text-navy"
              >
                <RotateCcw size={11} /> Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3-Column Visual Package Cards */}
      {loading ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            >
              <div className="h-36 bg-slate-100" />
              <div className="p-5">
                <div className="h-3 w-28 rounded bg-slate-100" />
                <div className="mt-3 h-5 w-3/4 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                <div className="mt-6 h-10 rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isDeleting = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-200/60"
              >
                {/* Cover image, with the original gradient treatment as the fallback. */}
                <div
                  className={`relative h-40 overflow-hidden bg-gradient-to-br ${CARD_GRADIENTS[item.category]}`}
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={`${item.title} cover`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 opacity-35"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle at 20% 20%, white 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, white 0 2px, transparent 3px)',
                        backgroundSize: '36px 36px',
                      }}
                    />
                  )}

                  <span className="absolute left-4 top-4">
                    <AdminStatusBadge value={item.status} />
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleStatus(item)}
                    disabled={busyPackageId === item.id}
                    className="absolute right-3.5 top-3.5 rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] font-bold text-navy shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-teal"
                  >
                    {item.status === 'Published' ? 'Unpublish' : 'Publish'}
                  </button>

                  <div className="absolute bottom-3.5 left-4 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-navy shadow-sm backdrop-blur-sm">
                    <Star size={11} className="text-coral" fill="currentColor" />
                    <span>{item.bookings >= 30 ? 'Top seller' : 'Featured catalog item'}</span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-teal">
                    <span>{item.category}</span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <CalendarDays size={11} /> {item.duration}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-extrabold leading-snug text-navy">
                    {item.title}
                  </h2>

                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-teal" />
                      {item.destination}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock size={11} /> {item.updatedAt}
                    </span>
                  </div>

                  {/* Price & Actions Footer */}
                  <div className="mt-auto pt-5">
                    {isDeleting ? (
                      <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs">
                        <span className="font-bold text-rose-700">Delete package?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg bg-white px-2.5 py-1 font-bold text-slate-600 hover:text-navy"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={busyPackageId === item.id}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-end justify-between border-t border-slate-100 pt-4">
                        <div>
                          <div className="font-display text-xl font-extrabold tabular-nums text-navy">
                            {peso(item.price)}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-slate-400">
                            {item.bookings} bookings
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.title}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-teal hover:bg-teal/5 hover:text-teal"
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <Globe size={30} className="mx-auto text-slate-300" />
          <p className="mt-3 font-display text-base font-bold text-navy">
            {items.length === 0 ? 'No packages yet' : 'No packages match your filters'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {items.length === 0
              ? 'Add your first package to start building the storefront.'
              : 'Try clearing your search query or switching categories.'}
          </p>
          {items.length === 0 ? (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-coral px-4 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600"
            >
              <Plus size={13} /> Add first package
            </button>
          ) : hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              <RotateCcw size={13} /> Reset filters
            </button>
          )}
        </div>
      )}

      {/* Create / Edit Package Modal */}
      {modalOpen && (
        <div
          onClick={() => !saving && setModalOpen(false)}
          className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center bg-navy/45 p-0 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="package-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal">
                  {editing ? 'Update package' : 'New itinerary'}
                </div>
                <h2
                  id="package-modal-title"
                  className="mt-1 font-display text-xl font-extrabold text-navy"
                >
                  {editing ? editing.title : 'Create tour package'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-navy"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="mt-5 space-y-4">
              <details open className="rounded-2xl border border-slate-200 p-4">
                <summary className="cursor-pointer font-display text-sm font-bold text-navy">
                  General &amp; Media
                </summary>
                <div className="mt-4 space-y-4">
              <ImageUploadField value={imageUrl} onChange={setImageUrl} />

              <label className="block text-xs font-bold text-slate-600">
                Short description <span className="font-medium text-slate-400">(optional)</span>
                <textarea
                  name="shortDescription"
                  defaultValue={editing?.shortDescription ?? ''}
                  rows={2}
                  maxLength={500}
                  placeholder="A short overview for the storefront"
                  className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                />
              </label>

              <label className="block text-xs font-bold text-slate-600">
                Package title
                <input
                  name="title"
                  autoFocus
                  defaultValue={editing?.title ?? ''}
                  required
                  maxLength={180}
                  placeholder="e.g., El Nido Lagoon & Island Hopping"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                />
              </label>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-600">
                  Destination
                  <input
                    name="destination"
                    defaultValue={editing?.destination ?? ''}
                    required
                    maxLength={120}
                    placeholder="Palawan, Philippines"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  />
                </label>

                <label className="block text-xs font-bold text-slate-600">
                  Category
                  <select
                    name="category"
                    defaultValue={editing?.category ?? 'Domestic'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  >
                    <option value="Domestic">Domestic</option>
                    <option value="International">International</option>
                    <option value="Activities">Activities</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-600">
                  Duration
                  <input
                    name="duration"
                    defaultValue={editing?.duration ?? '3D / 2N'}
                    required
                    maxLength={80}
                    placeholder="e.g., 3 days / 2 nights"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  />
                </label>

                <label className="block text-xs font-bold text-slate-600">
                  Visibility
                  <select
                    name="status"
                    defaultValue={editing?.status ?? 'Published'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  >
                    <option value="Published">Published</option>
                    <option value="Draft">Draft</option>
                  </select>
                </label>
              </div>
                </div>
              </details>

              <details
                open={pricingSectionOpen}
                onToggle={(e) => setPricingSectionOpen(e.currentTarget.open)}
                className="rounded-2xl border border-slate-200 p-4"
              >
                <summary className="cursor-pointer font-display text-sm font-bold text-navy">
                  Pricing &amp; Capacity
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-600">
                      Promo price (PHP)
                      <input name="price" type="number" inputMode="decimal" min={0.01} step="0.01"
                        defaultValue={editing?.price ?? 9900} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                      <span className="mt-1 block font-medium text-slate-400">Current offer price per traveler.</span>
                    </label>
                    <label className="block text-xs font-bold text-slate-600">
                      Regular price (PHP)
                      <input name="originalPrice" type="number" inputMode="decimal" min={0.01} step="0.01"
                        defaultValue={editing?.originalPrice ?? editing?.price ?? 9900} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                      <span className="mt-1 block font-medium text-slate-400">Must be at least the promo price.</span>
                    </label>
                  </div>
                  <label className="block text-xs font-bold text-slate-600">
                    Departure city
                    <input name="departureCity" defaultValue={editing?.departureCity ?? 'Manila (MNL)'} required maxLength={120}
                      placeholder="Manila (MNL), Cebu (CEB), or Land Arrangement Only"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-600">
                      Minimum travelers
                      <input name="minPax" type="number" min={1} max={100} defaultValue={editing?.minPax ?? 1} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                    </label>
                    <label className="block text-xs font-bold text-slate-600">
                      Maximum slots per date
                      <input name="maxSlotsPerDate" type="number" min={1} max={1000} defaultValue={editing?.maxSlotsPerDate ?? 20} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                    </label>
                    <label className="block text-xs font-bold text-slate-600">
                      Booking cutoff (days before travel)
                      <input name="cutoffDaysBeforeTravel" type="number" min={0} max={365} defaultValue={editing?.cutoffDaysBeforeTravel ?? 3} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                    </label>
                    <label className="block text-xs font-bold text-slate-600">
                      Deposit percentage
                      <input name="depositPercent" type="number" min={1} max={99} defaultValue={editing?.depositPercent ?? 30} required
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <input name="allowDepositOption" type="checkbox" defaultChecked={editing?.allowDepositOption ?? true}
                      className="h-4 w-4 accent-teal" />
                    Allow reservation deposit
                  </label>
                </div>
              </details>

              <details
                open={itinerarySectionOpen}
                onToggle={(e) => setItinerarySectionOpen(e.currentTarget.open)}
                className="rounded-2xl border border-slate-200 p-4"
              >
                <summary className="cursor-pointer font-display text-sm font-bold text-navy">
                  Itinerary &amp; Policies
                </summary>
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold text-slate-600">Day-by-day itinerary</h3>
                        <p className="mt-1 text-[11px] font-medium text-slate-400">
                          Add each day separately. Leave a day blank to skip it.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItineraryDrafts((days) => [...days, { title: '', description: '' }])}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-teal/20 px-3 py-2 text-[11px] font-bold text-teal transition hover:bg-teal/5"
                      >
                        <Plus size={12} /> Add day
                      </button>
                    </div>
                    <div className="mt-3 space-y-3">
                      {itineraryDrafts.map((day, index) => (
                        <fieldset key={index} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                          <legend className="px-1 text-[11px] font-extrabold text-navy">Day {index + 1}</legend>
                          <label className="block text-xs font-bold text-slate-600">
                            Day title
                            <input
                              value={day.title}
                              onChange={(event) => setItineraryDrafts((days) => days.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, title: event.target.value } : item))}
                              maxLength={120}
                              placeholder="e.g., Arrival and hotel check-in"
                              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/15"
                            />
                          </label>
                          <label className="mt-3 block text-xs font-bold text-slate-600">
                            Activities and details
                            <textarea
                              value={day.description}
                              onChange={(event) => setItineraryDrafts((days) => days.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, description: event.target.value } : item))}
                              rows={2}
                              maxLength={1000}
                              placeholder="Describe the planned stops, meals, or activities."
                              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/15"
                            />
                          </label>
                          {itineraryDrafts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setItineraryDrafts((days) => days.filter((_, itemIndex) => itemIndex !== index))}
                              aria-label={`Remove day ${index + 1}`}
                              className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                            >
                              <X size={12} /> Remove day
                            </button>
                          )}
                        </fieldset>
                      ))}
                    </div>
                  </div>
                  <label className="block text-xs font-bold text-slate-600">
                    Inclusions <span className="font-normal text-slate-400">(one item per line)</span>
                    <textarea name="inclusions" rows={3} defaultValue={(editing?.inclusions ?? []).join('\n')}
                      placeholder={'Hotel accommodation\nDaily breakfast\nAirport transfers'}
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Exclusions <span className="font-normal text-slate-400">(one item per line)</span>
                    <textarea name="exclusions" rows={3} defaultValue={(editing?.exclusions ?? []).join('\n')}
                      placeholder={'Airfare\nTravel insurance\nPersonal expenses'}
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Cancellation policy
                    <textarea name="cancellationPolicy" rows={3} maxLength={2000}
                      defaultValue={editing?.cancellationPolicy ?? ''}
                      placeholder="Free cancellation up to 7 days before departure; 50% fee within 3–6 days."
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15" />
                  </label>
                </div>
              </details>

              {formError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {formError}
                </p>
              )}

              <div className="flex gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => !saving && setModalOpen(false)}
                  disabled={saving}
                  className="min-h-11 rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 transition hover:border-navy hover:text-navy"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-coral py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600 active:scale-[0.99]"
                >
                  <span className="relative grid h-4 w-4 shrink-0 place-items-center">
                    <Clock
                      size={15}
                      className={`absolute transition-all duration-200 ${saving ? 'animate-pulse scale-100 opacity-100 blur-0' : 'scale-75 opacity-0 blur-sm'}`}
                    />
                    <Check
                      size={15}
                      className={`absolute transition-all duration-200 ${saving ? 'scale-75 opacity-0 blur-sm' : 'scale-100 opacity-100 blur-0'}`}
                    />
                  </span>
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Create package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-xl ${
            toast.isError ? 'bg-rose-700' : 'bg-navy'
          }`}
        >
          <CheckCircle2
            size={16}
            className={`${toast.isError ? 'text-rose-200' : 'confirmation-pulse text-teal-300'}`}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}