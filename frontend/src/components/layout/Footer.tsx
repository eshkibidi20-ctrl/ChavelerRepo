import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, Phone, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '@/components/layout/Brand';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div>
          <Brand />
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-slate-500">
            Thoughtful trips for curious people. Based in the Philippines, open to the world.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy">Explore</h4>
          <nav aria-label="Footer navigation" className="mt-4 space-y-2.5 text-xs font-semibold text-slate-500">
            <Link className="block rounded transition hover:text-teal" to="/packages">
              All packages
            </Link>
            <Link className="block rounded transition hover:text-teal" to="/packages?category=Domestic">
              Domestic escapes
            </Link>
            <Link className="block rounded transition hover:text-teal" to="/packages?category=International">
              International tours
            </Link>
            <Link className="block rounded transition hover:text-teal" to="/visa-assistance">
              Visa assistance
            </Link>
            <Link className="block rounded transition hover:text-teal" to="/account">
              My bookings
            </Link>
          </nav>
        </div>

        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy">Talk to us</h4>
          <div className="mt-4 space-y-3 text-xs text-slate-500">
            <a
              href="mailto:hello@chaveler.ph"
              className="flex items-center gap-2 font-medium transition hover:text-teal"
            >
              <Mail size={14} className="text-teal" />
              hello@chaveler.ph
            </a>
            <a
              href="tel:+639178224488"
              className="flex items-center gap-2 font-medium transition hover:text-teal"
            >
              <Phone size={14} className="text-teal" />
              +63 917 822 4488
            </a>
            <p className="flex items-center gap-2">
              <Clock size={14} className="text-slate-400" />
              Mon–Sat, 9:00 AM–6:00 PM
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy">
            Stay in the loop
          </h4>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            New destinations, smart tips, and member-only offers.
          </p>
          {subscribed ? (
            <div
              role="status"
              className="mt-3 rounded-xl border border-teal/25 bg-teal/10 p-3.5 text-xs"
            >
              <p className="flex items-center gap-1.5 font-bold text-teal">
                <CheckCircle2 size={14} /> Request noted
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                For instant promos or custom quotes, email{' '}
                <a href="mailto:hello@chaveler.ph" className="font-semibold text-teal underline">
                  hello@chaveler.ph
                </a>
                .
              </p>
              <button
                type="button"
                onClick={() => setSubscribed(false)}
                className="mt-2 text-[11px] font-semibold text-slate-600 underline hover:text-navy"
              >
                Add another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="mt-3 flex">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                aria-label="Email address for newsletter"
                className="min-w-0 flex-1 rounded-l-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-navy outline-none transition focus:border-teal"
              />
              <button
                type="submit"
                className="rounded-r-xl bg-teal px-4 text-xs font-bold text-white transition hover:bg-teal-700"
              >
                Join
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="border-t border-slate-200/80 px-5 py-4 text-center text-[11px] font-semibold text-slate-400">
        © 2026 Chaveler Travel &amp; Tours <span className="mx-2">·</span>{' '}
        <span className="text-teal">Curated trips &amp; visa assistance</span>
      </div>
    </footer>
  );
}