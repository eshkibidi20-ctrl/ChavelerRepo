import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Package,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { getAdminDashboard } from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import type { AdminDashboardData } from '@/admin/types';
import AdminStatusBadge from '@/components/ui/AdminStatusBadge';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

const PERIODS = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
] as const;

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [periodId, setPeriodId] = useState<(typeof PERIODS)[number]['id']>('30d');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadError(null);
    void getAdminDashboard(periodId)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load dashboard data.');
      });
    return () => {
      active = false;
    };
  }, [periodId]);

  if (!data) {
    return (
      <div className="space-y-6">
        {loadError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {loadError}
          </p>
        ) : (
          <>
            <div className="h-20 w-72 animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-2xl bg-white p-5 shadow-2xs" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-2xl bg-white shadow-2xs" />
          </>
        )}
      </div>
    );
  }

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const metrics = [
    {
      label: 'Total revenue',
      value: peso(data.totalRevenue),
      change: `${data.revenueChange >= 0 ? '+' : ''}${data.revenueChange.toFixed(1)}%`,
      icon: CircleDollarSign,
      tone: 'bg-teal/10 text-teal',
      to: '/admin/bookings',
    },
    {
      label: 'Total bookings',
      value: data.bookings.toString(),
      change: `${data.bookingsChange >= 0 ? '+' : ''}${data.bookingsChange.toFixed(1)}%`,
      icon: ClipboardList,
      tone: 'bg-orange-50 text-coral',
      to: '/admin/bookings',
    },
    {
      label: 'Pending visa cases',
      value: data.pendingVisaCases.toString(),
      change: 'Needs attention',
      icon: CalendarDays,
      tone: 'bg-blue-50 text-blue-600',
      to: '/admin/visa-inquiries',
    },
    {
      label: 'Payments awaiting verification',
      value: data.paymentsAwaitingVerification.toString(),
      change: 'Review receipts',
      icon: ClipboardList,
      tone: 'bg-amber-50 text-amber-700',
      to: '/admin/bookings',
    },
    {
      label: 'Monthly revenue vs. bookings',
      value: peso(data.monthlyRevenue),
      change: `${data.monthlyBookings} bookings this month`,
      icon: CircleDollarSign,
      tone: 'bg-teal/10 text-teal',
      to: '/admin/bookings',
    },
    {
      label: 'Active packages',
      value: data.activePackages.toString(),
      change: `${data.draftPackages} drafts`,
      icon: Package,
      tone: 'bg-slate-100 text-slate-600',
      to: '/admin/packages',
    },
  ];

  const maxPackageBookings = Math.max(
    1,
    ...data.popularPackages.map((item) => item.bookings),
  );

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            {todayLabel}
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Welcome, {user?.name?.split(' ')[0] ?? 'Administrator'}.
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Here’s what’s happening across Chaveler today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Select reporting period"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
          >
            {PERIODS.map((period) => (
              <button
                key={period.id}
                type="button"
                onClick={() => setPeriodId(period.id)}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                  periodId === period.id
                    ? 'bg-navy text-white'
                    : 'text-slate-500 hover:text-navy'
                }`}
              >
                {period.label}
              </button>
            ))}
          </div>

          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-2 rounded-xl bg-coral px-4 py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600"
          >
            <Plus size={15} /> New package
          </Link>
        </div>
      </div>

      {loadError && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {/* KPI Metric Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({ label, value, change, icon: Icon, tone, to }) => (
          <Link
            to={to}
            key={label}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
                <Icon size={19} />
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-teal">
                <TrendingUp size={12} /> {change}
              </span>
            </div>
            <div className="mt-5 font-display text-2xl font-extrabold tracking-tight text-navy group-hover:text-teal">
              {value}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>{label}</span>
              <ArrowUpRight
                size={13}
                className="opacity-0 transition group-hover:opacity-100 group-hover:text-teal"
              />
            </div>
          </Link>
        ))}
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-navy">Upcoming departures</h2>
            <p className="mt-0.5 text-xs text-slate-400">Confirmed trips leaving in the next 7 days</p>
          </div>
          <Link to="/admin/bookings" className="text-xs font-bold text-teal hover:underline">Booking desk</Link>
        </div>
        {data.upcomingDepartures.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.upcomingDepartures.map((booking) => (
              <div key={`${booking.id}-${booking.travelDate}`} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 text-xs">
                <p className="font-bold text-navy">{booking.packageTitle}</p>
                <p className="mt-1 text-slate-500">{booking.travelDate} · {booking.traveler}</p>
                <p className="mt-1 text-slate-400">{booking.guests} travelers · {booking.referenceCode}</p>
              </div>
            ))}
          </div>
        ) : <p className="mt-4 text-xs text-slate-400">No departures scheduled in the next 7 days.</p>}
      </section>

      {/* Main Table & Popular Packages */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Recent bookings</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                The latest activity from your storefront
              </p>
            </div>
            <Link
              to="/admin/bookings"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-teal transition hover:bg-teal/10"
            >
              View all <ChevronRight size={14} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">Traveler</th>
                  <th className="px-5 py-3.5">Package</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentBookings.slice(0, 5).map((booking) => (
                  <tr className="text-xs transition hover:bg-slate-50/70" key={booking.id}>
                    <td className="px-5 py-4">
                      <div className="font-bold text-navy">{booking.traveler}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {booking.referenceCode}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-600">
                      {booking.packageTitle}
                    </td>
                    <td className="px-5 py-4 text-slate-500">{booking.travelDate}</td>
                    <td className="px-5 py-4 font-extrabold tabular-nums text-navy">
                      {peso(booking.amount)}
                    </td>
                    <td className="px-5 py-4">
                      <AdminStatusBadge value={booking.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-navy">Top packages</h2>
                <p className="mt-0.5 text-xs text-slate-400">By booking volume</p>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal/10 text-teal">
                <Package size={18} />
              </span>
            </div>

            <div className="mt-6 space-y-4">
              {data.popularPackages.map((item, index) => {
                const widthPercent = Math.round((item.bookings / maxPackageBookings) * 100);
                return (
                  <div className="flex items-center gap-3" key={item.id}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-[11px] font-extrabold text-slate-500">
                      0{index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-navy">{item.title}</span>
                        <span className="text-xs font-extrabold tabular-nums text-navy">
                          {item.bookings}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal transition-all duration-500"
                          style={{ width: `${Math.max(15, widthPercent)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            to="/admin/packages"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-xs font-bold text-navy transition hover:border-teal hover:text-teal"
          >
            Manage all packages <ArrowUpRight size={14} />
          </Link>
        </section>
      </div>
    </div>
  );
}