import { useRef } from 'react';
import { Printer, X } from 'lucide-react';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import type { BookingDto } from '@/types/travel';

interface VoucherViewProps {
  booking: BookingDto;
  onClose: () => void;
}

export default function VoucherView({ booking, onClose }: VoucherViewProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, onClose, dialogRef);

  return (
    <div
      onClick={onClose}
      className="overlay-reveal fixed inset-0 z-[70] overflow-y-auto bg-navy/70 p-4 backdrop-blur-sm sm:p-8"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="voucher-view-title"
        onClick={(e) => e.stopPropagation()}
        className="mx-auto max-w-3xl"
      >
        <div className="flex justify-end gap-2 pb-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="touch-target inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
          >
            <Printer size={16} /> Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voucher"
            className="touch-target grid place-items-center rounded-xl bg-white px-3 py-2.5 text-navy transition hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <article className="voucher-print rounded-3xl bg-white p-7 shadow-2xl sm:p-10">
        <header className="flex items-start justify-between gap-5 border-b-2 border-teal pb-6">
          <div>
            <img
              src="/chaveler-logo.png"
              alt="Chaveler Travel & Tours"
              className="h-12 w-auto object-contain"
            />
            <p className="mt-1.5 text-xs font-semibold uppercase tracking-[.18em] text-teal">Travel voucher</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Reference</p><p className="mt-1 font-mono text-sm font-extrabold text-navy">{booking.referenceCode}</p>
            <p className="mt-2">Voucher number</p><p className="mt-1 font-mono text-sm font-extrabold text-navy">{booking.voucherCode}</p>
          </div>
        </header>
        <div className="mt-7 grid gap-7 sm:grid-cols-[1fr_150px]">
          <section>
            <p className="text-xs font-bold uppercase tracking-wider text-teal">Confirmed itinerary</p>
            <h1 id="voucher-view-title" className="mt-2 font-display text-2xl font-extrabold text-navy">{booking.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{booking.destination}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-slate-400">Lead traveler</dt><dd className="mt-1 font-bold text-navy">{booking.leadTraveler}</dd></div>
              <div><dt className="text-xs text-slate-400">Travelers</dt><dd className="mt-1 font-bold text-navy">{booking.guestCount} guests</dd></div>
              <div><dt className="text-xs text-slate-400">Travel date</dt><dd className="mt-1 font-bold text-navy">{booking.date}</dd></div>
              <div><dt className="text-xs text-slate-400">Departure city</dt><dd className="mt-1 font-bold text-navy">{booking.departureCity || 'To be confirmed'}</dd></div>
            </dl>
          </section>
          <div className="grid h-36 w-36 place-items-center border-4 border-navy p-2" aria-label="Voucher QR code placeholder">
            <div className="voucher-code-placeholder h-full w-full" />
          </div>
        </div>
        {booking.itinerary?.length ? (
          <section className="mt-8">
            <h2 className="font-display text-base font-bold text-navy">Itinerary summary</h2>
            <ol className="mt-3 space-y-2 text-sm text-slate-600">
              {booking.itinerary.map((day) => (
                <li key={day.dayNumber}><strong className="text-navy">Day {day.dayNumber}: {day.title}</strong>
                  {day.description && <span> — {day.description}</span>}</li>
              ))}
            </ol>
          </section>
        ) : null}
        {booking.inclusions?.length ? (
          <section className="mt-7">
            <h2 className="font-display text-base font-bold text-navy">Included</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{booking.inclusions.join(' · ')}</p>
          </section>
        ) : null}
        <footer className="mt-8 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500">
          For assistance while traveling, contact Chaveler at <strong className="text-navy">hello@chaveler.ph</strong>.
          Keep this voucher and a valid photo ID available during your trip.
        </footer>
      </article>
      </div>
    </div>
  );
}
