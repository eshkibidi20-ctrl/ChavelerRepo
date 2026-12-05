import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Mail,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users as UsersIcon,
  X,
} from 'lucide-react';
import {
  getAdminUsers,
  inviteAdminUser,
  removeAdminUser,
  updateAdminUserRole,
} from '@/services/adminService';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import type { AdminUser } from '@/admin/types';
import AdminStatusBadge from '@/components/ui/AdminStatusBadge';

export default function AdminUsers() {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const inviteDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y(inviteOpen, () => setInviteOpen(false), inviteDialogRef);

  useEffect(() => {
    let active = true;
    void getAdminUsers()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load team members.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeCount = items.filter((u) => u.status === 'Active').length;
  const invitedCount = items.filter((u) => u.status === 'Invited').length;

  const handleInvite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      setError(null);
      const newUser = await inviteAdminUser({
        name: String(form.get('name') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        role: String(form.get('role') ?? 'Staff') as AdminUser['role'],
      });
      setItems((prev) => [...prev, newUser]);
      setInviteOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not invite this teammate.');
    }
  };

  const updateRole = async (id: string, role: AdminUser['role']) => {
    try {
      setError(null);
      const updated = await updateAdminUserRole(id, role);
      setItems((prev) => prev.map((user) => (user.id === id ? updated : user)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this role.');
    }
  };

  const removeUser = async (id: string) => {
    try {
      setError(null);
      await removeAdminUser(id);
      setItems((prev) => prev.filter((user) => user.id !== id));
      setConfirmRemoveId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove this user.');
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            Workspace access
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy">Users &amp; access</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage team permissions and invite travel coordinators.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-coral px-4 py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600"
        >
          <UserPlus size={15} /> Invite teammate
        </button>
      </div>

      {/* Live Metric Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <UsersIcon size={19} className="text-teal" />
          <div className="mt-5 font-display text-2xl font-extrabold text-navy">{items.length}</div>
          <div className="mt-1 text-xs text-slate-400">
            Total members ({activeCount} active)
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <ShieldCheck size={19} className="text-coral" />
          <div className="mt-5 font-display text-2xl font-extrabold text-navy">
            {new Set(items.map((item) => item.role)).size}
          </div>
          <div className="mt-1 text-xs text-slate-400">Access roles (Admin, Staff, Viewer)</div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <Mail size={19} className="text-blue-600" />
          <div className="mt-5 font-display text-2xl font-extrabold text-navy">{invitedCount}</div>
          <div className="mt-1 text-xs text-slate-400">Pending invitations</div>
        </div>
      </div>

      {/* Team Table */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        {error && (
          <p role="alert" className="border-b border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="font-display text-lg font-bold text-navy">Team members</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Invitation records are stored here; email invitation delivery is not configured.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="px-5 py-4">Member</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Last active</th>
                <th className="px-5 py-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-400">Loading team members…</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-400">No team members found.</td></tr>
              ) : items.map((user) => (
                <tr className="text-xs transition hover:bg-slate-50/70" key={user.id}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal/10 text-xs font-extrabold text-teal">
                        {user.name
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)}
                      </span>
                      <span>
                        <strong className="block text-navy">{user.name}</strong>
                        <small className="mt-0.5 block text-slate-400">{user.email}</small>
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={user.role}
                      onChange={(e) => updateRole(user.id, e.target.value as AdminUser['role'])}
                      aria-label={`Role for ${user.name}`}
                      className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-navy outline-none transition focus:border-teal focus:bg-white"
                    >
                      <option value="Administrator">Administrator</option>
                      <option value="Staff">Staff</option>
                      <option value="Viewer">Viewer</option>
                    </select>
                  </td>
                  <td className="px-5 py-4">
                    <AdminStatusBadge value={user.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {user.lastActive ? new Date(user.lastActive).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {user.status === 'Invited' && (
                        <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                          Invitation pending
                        </span>
                      )}
                      {confirmRemoveId === user.id ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1">
                          <span className="text-[11px] font-bold text-rose-700">Remove?</span>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeUser(user.id)}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(user.id)}
                          aria-label={`Remove ${user.name}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-coral/10 hover:text-coral"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Teammate Modal */}
      {inviteOpen && (
        <div
          onClick={() => setInviteOpen(false)}
          className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center bg-navy/45 p-0 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <div
            ref={inviteDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal">
                  Team invitation
                </div>
                <h2
                  id="invite-modal-title"
                  className="mt-1 font-display text-xl font-extrabold text-navy"
                >
                  Invite a teammate
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close modal"
                className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-navy"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleInvite} className="mt-5 space-y-4">
              <label className="block text-xs font-bold text-slate-600">
                Full name
                <input
                  name="name"
                  required
                  placeholder="Sofia Cruz"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                />
              </label>

              <label className="block text-xs font-bold text-slate-600">
                Work email
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="sofia@chaveler.ph"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                />
              </label>

              <label className="block text-xs font-bold text-slate-600">
                Role &amp; permissions
                <select
                  name="role"
                  defaultValue="Staff"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-navy outline-none focus:border-teal focus:bg-white"
                >
                  <option value="Staff">Staff — Manage bookings &amp; visa inquiries</option>
                  <option value="Administrator">Administrator — Full workspace &amp; settings</option>
                  <option value="Viewer">Viewer — Read-only reports</option>
                </select>
              </label>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 hover:border-navy hover:text-navy"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-coral py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 hover:bg-orange-600"
                >
                  <Send size={14} /> Send invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}