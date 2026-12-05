import { useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  Globe2,
  KeyRound,
  LockKeyhole,
  Save,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  getAdminWorkspaceSettings,
  updateAdminWorkspaceSettings,
} from '@/services/adminService';
import type { AdminWorkspaceSettings } from '@/admin/types';

const DEFAULT_SETTINGS: AdminWorkspaceSettings = {
  businessName: 'Chaveler Travel Co.',
  supportEmail: 'hello@chaveler.ph',
  timeZone: 'Asia/Manila',
  requirePaymentReview: true,
  autoSendVouchers: true,
  inquiryAlerts: true,
  dailyDigest: false,
};

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
        checked ? 'justify-end bg-teal' : 'justify-start bg-slate-200'
      }`}
    >
      <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
    </button>
  );
}

export default function AdminSettings() {
  const { changePassword } = useAuth();
  const [tab, setTab] = useState<'General' | 'Notifications' | 'Security'>('General');
  const [settings, setSettings] = useState<AdminWorkspaceSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getAdminWorkspaceSettings()
      .then((result) => {
        if (active) setSettings(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load workspace settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await updateAdminWorkspaceSettings(settings);
      setSettings(updated);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save workspace settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setError(null);
    setPasswordMessage(null);
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Password updated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update your password.');
    }
  };

  return (
    <form onSubmit={handleSave}>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            Workspace preferences
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy">Settings</h1>
          <p className="mt-2 text-sm text-slate-500">
            Keep your team workspace aligned with the way you operate.
          </p>
        </div>

        {saved && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal/20 bg-teal/10 px-3.5 py-2 text-xs font-bold text-teal"
          >
            <Check size={14} className="confirmation-pulse" /> Changes saved
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[220px_1fr]">
        {/* Section Tabs */}
        <aside className="flex gap-1.5 overflow-x-auto lg:flex-col lg:space-y-1">
          {[
            { id: 'General', icon: SlidersHorizontal },
            { id: 'Notifications', icon: Bell },
            { id: 'Security', icon: LockKeyhole },
          ].map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as 'General' | 'Notifications' | 'Security')}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-3 text-left text-xs font-bold transition ${
                tab === id
                  ? 'bg-navy text-white shadow-sm'
                  : 'bg-white text-slate-500 hover:text-navy lg:bg-transparent lg:hover:bg-white'
              }`}
            >
              <Icon size={15} /> {id}
            </button>
          ))}
        </aside>

        {/* Active Tab Content */}
        <div className="space-y-5">
          {tab === 'General' && (
            <>
              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal/10 text-teal">
                    <Globe2 size={18} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-navy">Business profile</h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      The details shown on customer vouchers and email footers.
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                    Business name
                    <input
                      value={settings.businessName}
                      onChange={(event) => setSettings((current) => ({ ...current, businessName: event.target.value }))}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    Support email
                    <input
                      type="email"
                      value={settings.supportEmail}
                      onChange={(event) => setSettings((current) => ({ ...current, supportEmail: event.target.value }))}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    Timezone
                    <select
                      value={settings.timeZone}
                      onChange={(event) => setSettings((current) => ({ ...current, timeZone: event.target.value }))}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-navy outline-none focus:border-teal focus:bg-white"
                    >
                      <option value="Asia/Manila">Asia/Manila (GMT+8)</option>
                      <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
                <h2 className="font-display text-lg font-bold text-navy">Booking workflow</h2>
                <div className="mt-5 divide-y divide-slate-100">
                  <div className="flex items-center justify-between gap-5 py-4 first:pt-0">
                    <span>
                      <strong className="block text-sm text-navy">Require payment review</strong>
                      <small className="mt-1 block text-xs text-slate-400">
                        Keep new bookings pending until a teammate verifies deposit proof.
                      </small>
                    </span>
                    <ToggleSwitch
                      label="Require payment review"
                      checked={settings.requirePaymentReview}
                      onChange={(next) => setSettings((current) => ({ ...current, requirePaymentReview: next }))}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-5 py-4 last:pb-0">
                    <span>
                      <strong className="block text-sm text-navy">Auto-send e-vouchers</strong>
                      <small className="mt-1 block text-xs text-slate-400">
                        Email PDF itinerary vouchers immediately once status becomes Confirmed.
                      </small>
                    </span>
                    <ToggleSwitch
                      label="Auto-send e-vouchers"
                      checked={settings.autoSendVouchers}
                      onChange={(next) => setSettings((current) => ({ ...current, autoSendVouchers: next }))}
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {tab === 'Notifications' && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal/10 text-teal">
                  <Bell size={18} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-navy">Team notifications</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Choose which events trigger instant coordinator alerts.
                  </p>
                </div>
              </div>

              <div className="mt-6 divide-y divide-slate-100">
                <div className="flex items-center justify-between gap-5 py-4 first:pt-0">
                  <span>
                    <strong className="block text-sm text-navy">New visa inquiry alerts</strong>
                    <small className="mt-1 block text-xs text-slate-400">
                      Notify visa specialists immediately when a traveler submits a request.
                    </small>
                  </span>
                  <ToggleSwitch
                    label="New visa inquiry alerts"
                    checked={settings.inquiryAlerts}
                    onChange={(next) => setSettings((current) => ({ ...current, inquiryAlerts: next }))}
                  />
                </div>

                <div className="flex items-center justify-between gap-5 py-4 last:pb-0">
                  <span>
                    <strong className="block text-sm text-navy">Morning operations digest</strong>
                    <small className="mt-1 block text-xs text-slate-400">
                      Send a daily 8:00 AM summary of departing trips and pending payments.
                    </small>
                  </span>
                  <ToggleSwitch
                    label="Morning operations digest"
                    checked={settings.dailyDigest}
                    onChange={(next) => setSettings((current) => ({ ...current, dailyDigest: next }))}
                  />
                </div>
              </div>
            </section>
          )}

          {tab === 'Security' && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal/10 text-teal">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-navy">Security &amp; access</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Protect customer booking records and admin actions.
                  </p>
                </div>
              </div>

              <div className="mt-6 divide-y divide-slate-100">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
                  Two-factor authentication is not configured for this workspace. The setting is
                  not shown as enabled until an authentication flow is implemented.
                </div>

                <div className="pt-5">
                  <div className="flex items-center gap-2 text-xs font-bold text-navy">
                    <KeyRound size={14} className="text-teal" /> Change your password
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      placeholder="Current password"
                      className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="New password (12+ characters)"
                      className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Confirm new password"
                      className="rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                    />
                  </div>
                  {passwordMessage && <p role="status" className="mt-3 text-xs font-bold text-teal">{passwordMessage}</p>}
                  <button
                    type="button"
                    onClick={() => void handleChangePassword()}
                    disabled={!currentPassword || !newPassword || !confirmPassword}
                    className="mt-3 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-navy transition hover:border-teal hover:text-teal disabled:opacity-50"
                  >
                    Change password
                  </button>
                </div>
              </div>
            </section>
          )}

          {tab !== 'Security' && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading || saving}
                className="inline-flex items-center gap-2 rounded-xl bg-coral px-5 py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600 disabled:opacity-50"
              >
                <Save size={15} /> {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}