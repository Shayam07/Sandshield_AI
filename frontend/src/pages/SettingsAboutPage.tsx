import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCcw,
  Server,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { api, getStoredUser } from '../api/client';
import type { AlertRecipient, AppSettings, AuthUser, RegionSettings } from '../types';

interface SettingsPageProps {
  onDemoReset: () => void;
}

const TN_DISTRICTS = [
  'Chengalpattu',
  'Coimbatore',
  'Dindigul',
  'Erode',
  'Karur',
  'Krishnagiri',
  'Madurai',
  'Namakkal',
  'Nilgiris',
  'Salem',
  'Sivaganga',
  'Thanjavur',
  'Theni',
  'Tirunelveli',
  'Tiruppur',
  'Trichy',
];

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none';
const cardCls = 'rounded-xl bg-white border border-slate-200 shadow-sm p-5';

export const SettingsPage: React.FC<SettingsPageProps> = ({ onDemoReset }) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [recipients, setRecipients] = useState<AlertRecipient[]>([]);
  const [adminToken, setAdminToken] = useState('');
  const [actor, setActor] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [demoResetting, setDemoResetting] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(getStoredUser());
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [newRecipient, setNewRecipient] = useState({
    display_name: '',
    role: '',
    channel: 'email' as 'sms' | 'email' | 'whatsapp',
    phone_number: '',
    email: '',
    district: '',
  });

  const load = async () => {
    setError(null);
    try {
      const appSettings = await api.getSettings();
      setSettings(appSettings);
      setActor(appSettings.profile.display_name);
      try {
        setRecipients(await api.getRecipients(adminToken, actor || appSettings.profile.display_name));
      } catch {
        setRecipients([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProfile = (key: keyof AppSettings['profile'], value: string) => {
    setSettings((prev) => (prev ? { ...prev, profile: { ...prev.profile, [key]: value } } : prev));
  };

  const updatePrefs = (key: keyof AppSettings['notification_preferences'], value: boolean | string) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            notification_preferences: {
              ...prev.notification_preferences,
              [key]: value,
            } as AppSettings['notification_preferences'],
          }
        : prev
    );
  };

  const updateThreshold = (key: keyof AppSettings['alert_thresholds'], value: number) => {
    setSettings((prev) =>
      prev ? { ...prev, alert_thresholds: { ...prev.alert_thresholds, [key]: value } } : prev
    );
  };

  const updateRegion = (key: keyof RegionSettings, value: string | number | string[]) => {
    setSettings((prev) =>
      prev ? { ...prev, region: { ...prev.region, [key]: value } as RegionSettings } : prev
    );
  };

  const validate = (): string | null => {
    if (!settings) return 'Settings are still loading.';
    const { alert_thresholds: t, notification_preferences: p, region } = settings;
    if (!p.sms_enabled && !p.email_enabled) return 'Enable at least one notification channel.';
    if (!(t.medium_min < t.high_min && t.high_min < t.critical_min)) {
      return 'Severity thresholds must increase: medium < high < critical.';
    }
    if (!region.monitored_districts.includes(region.default_district)) {
      return 'Default district must be one of the monitored Tamil Nadu districts.';
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(settings.profile.contact_email) && settings.profile.contact_email) {
      return 'Enter a valid contact email or leave it blank.';
    }
    return null;
  };

  const handleSave = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      setMessage(null);
      return;
    }
    if (!settings) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const saved = await api.saveSettings(
        {
          profile: settings.profile,
          notification_preferences: settings.notification_preferences,
          alert_thresholds: settings.alert_thresholds,
          region: settings.region,
        },
        adminToken,
        actor
      );
      setSettings(saved);
      setMessage('Settings saved. No provider credentials were stored in the application database.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setError(null);
    setMessage(null);
    try {
      const reset = await api.resetSettings(adminToken, actor);
      setSettings(reset);
      setMessage('Settings restored to Tamil Nadu defaults.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset settings.');
    } finally {
      setResetting(false);
    }
  };

  const handleDemoReset = async () => {
    setDemoResetting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.resetDemo();
      setMessage(res.message);
      onDemoReset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset demo data.');
    } finally {
      setDemoResetting(false);
    }
  };

  const handleAddRecipient = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const created = await api.createRecipient(
        {
          display_name: newRecipient.display_name,
          role: newRecipient.role,
          channel: newRecipient.channel,
          phone_number:
            newRecipient.channel === 'sms' || newRecipient.channel === 'whatsapp'
              ? newRecipient.phone_number
              : undefined,
          email: newRecipient.channel === 'email' ? newRecipient.email : undefined,
          district: newRecipient.district || undefined,
        },
        adminToken,
        actor
      );
      setRecipients((prev) => [...prev, created]);
      setNewRecipient({ display_name: '', role: '', channel: 'email', phone_number: '', email: '', district: '' });
      setMessage(
        created.channel === 'whatsapp'
          ? 'WhatsApp recipient added. Approved alerts will send a real WhatsApp message through Twilio.'
          : 'Recipient added. In demo mode no message will be sent.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add recipient.');
    }
  };

  const toggleRecipient = async (recipient: AlertRecipient) => {
    try {
      const updated = await api.setRecipientActive(recipient.id, !recipient.is_active, adminToken, actor);
      setRecipients((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update recipient.');
    }
  };

  const removeRecipient = async (recipient: AlertRecipient) => {
    try {
      await api.deleteRecipient(recipient.id, adminToken, actor);
      setRecipients((prev) => prev.filter((r) => r.id !== recipient.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete recipient.');
    }
  };

  const handleAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res =
        authMode === 'login'
          ? await api.login({ email: authForm.email, password: authForm.password })
          : await api.register({
              name: authForm.name,
              email: authForm.email,
              password: authForm.password,
            });
      setAuthUser(res.user);
      setActor(res.user.name);
      setAuthForm({ name: '', email: '', password: '' });
      setMessage('Signed in. Write actions will use your account name.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setAuthUser(null);
    setMessage('Signed out.');
  };

  if (!settings) {
    return <div className={cardCls}>{error ? <p className="text-sm text-rose-700">{error}</p> : 'Loading settings…'}</div>;
  }

  const status = settings.integration_status;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Settings</h2>
          <p className="text-xs text-slate-600 mt-1">
            Local operator preferences and notification configuration. Profile fields are contact details only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {settings.demo_mode && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> DEMO MODE · Synthetic Dataset
            </span>
          )}
          <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300 text-slate-700 text-xs font-mono">
            APP_ENV={settings.app_env}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> {message}
        </div>
      )}

      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Reviewer account</h3>
            <p className="text-[11px] text-slate-600 mt-1">
              In production, write actions need a signed-in account. Demo mode works without sign-in.
            </p>
          </div>
          {authUser ? (
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
                <UserRound className="w-3.5 h-3.5" /> {authUser.name} · {authUser.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuth} className="flex flex-wrap items-center gap-2">
              {authMode === 'register' && (
                <input
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                  placeholder="Name"
                  value={authForm.name}
                  onChange={(e) => setAuthForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              )}
              <input
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                placeholder="Email"
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <input
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                placeholder="Password"
                type="password"
                value={authForm.password}
                onChange={(e) => setAuthForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />{' '}
                {authBusy ? 'Working…' : authMode === 'login' ? 'Sign in' : 'Create account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                  setAuthError(null);
                }}
                className="text-[11px] text-emerald-700 underline"
              >
                {authMode === 'login' ? 'Create account' : 'Use sign in'}
              </button>
            </form>
          )}
        </div>
        {authError && <p className="text-xs text-rose-700 mt-2">{authError}</p>}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Profile & account</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Display name</span>
                <input
                  className={inputCls}
                  value={settings.profile.display_name}
                  onChange={(e) => updateProfile('display_name', e.target.value)}
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Role / reviewer title</span>
                <input
                  className={inputCls}
                  value={settings.profile.role}
                  onChange={(e) => updateProfile('role', e.target.value)}
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">District</span>
                <select
                  className={inputCls}
                  value={settings.profile.district}
                  onChange={(e) => updateProfile('district', e.target.value)}
                >
                  {TN_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Contact email (optional)</span>
                <input
                  className={inputCls}
                  value={settings.profile.contact_email}
                  onChange={(e) => updateProfile('contact_email', e.target.value)}
                  placeholder="operator@example.invalid"
                />
              </label>
            </div>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Notification preferences</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-800">
                  <MessageSquare className="w-4 h-4 text-emerald-700" /> SMS channel
                </span>
                <input
                  type="checkbox"
                  className="accent-emerald-600"
                  checked={settings.notification_preferences.sms_enabled}
                  onChange={(e) => updatePrefs('sms_enabled', e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="flex items-center gap-2 text-xs text-slate-800">
                  <Mail className="w-4 h-4 text-emerald-700" /> Email channel
                </span>
                <input
                  type="checkbox"
                  className="accent-emerald-600"
                  checked={settings.notification_preferences.email_enabled}
                  onChange={(e) => updatePrefs('email_enabled', e.target.checked)}
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Minimum severity</span>
                <select
                  className={inputCls}
                  value={settings.notification_preferences.severity_threshold}
                  onChange={(e) => updatePrefs('severity_threshold', e.target.value)}
                >
                  {['low', 'medium', 'high', 'critical'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="text-xs text-slate-800">Include evidence link</span>
                <input
                  type="checkbox"
                  className="accent-emerald-600"
                  checked={settings.notification_preferences.include_evidence_link}
                  onChange={(e) => updatePrefs('include_evidence_link', e.target.checked)}
                />
              </label>
            </div>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Alert severity thresholds</h3>
            <p className="text-[11px] text-slate-600 mb-4">
              Used to derive an alert severity from a detection risk score. Values must increase.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['medium_min', 'high_min', 'critical_min'] as const).map((key) => (
                <label key={key} className="block">
                  <span className="block text-[11px] font-medium text-slate-600 mb-1 capitalize">
                    {key.replace('_min', '')} ≥
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className={inputCls}
                    value={settings.alert_thresholds[key]}
                    onChange={(e) => updateThreshold(key, Number(e.target.value))}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Tamil Nadu region configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">State</span>
                <input className={inputCls} value={settings.region.state} readOnly />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Default district</span>
                <select
                  className={inputCls}
                  value={settings.region.default_district}
                  onChange={(e) => updateRegion('default_district', e.target.value)}
                >
                  {settings.region.monitored_districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4">
              <span className="block text-[11px] font-medium text-slate-600 mb-2">Monitored districts</span>
              <div className="flex flex-wrap gap-2">
                {TN_DISTRICTS.map((d) => {
                  const checked = settings.region.monitored_districts.includes(d);
                  return (
                    <label
                      key={d}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] cursor-pointer ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="accent-emerald-600"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? settings.region.monitored_districts.filter((x) => x !== d)
                            : [...settings.region.monitored_districts, d];
                          updateRegion('monitored_districts', next);
                        }}
                      />
                      {d}
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Notification recipients</h3>
            <div className="space-y-3">
              {recipients.length === 0 && (
                <p className="text-xs text-slate-600">No recipients configured yet. Add a placeholder or real contact below.</p>
              )}
              {recipients.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                >
                  <div className="text-xs">
                    <div className="font-medium text-slate-900">{r.display_name}</div>
                    <div className="text-slate-600 font-mono">
                      {r.channel === 'sms' || r.channel === 'whatsapp' ? r.phone_number : r.email} ·{' '}
                      {r.district || 'All districts'} · {r.role}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.is_demo && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] uppercase">
                        Demo
                      </span>
                    )}
                    <button
                      onClick={() => toggleRecipient(r)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700 hover:bg-slate-100"
                    >
                      {r.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => removeRecipient(r)}
                      className="p-1.5 rounded-md border border-slate-300 bg-white text-rose-700 hover:bg-rose-50"
                      aria-label={`Delete ${r.display_name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddRecipient} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-slate-200 pt-4">
              <input
                className={inputCls}
                placeholder="Display name"
                value={newRecipient.display_name}
                onChange={(e) => setNewRecipient({ ...newRecipient, display_name: e.target.value })}
                required
              />
              <input
                className={inputCls}
                placeholder="Role"
                value={newRecipient.role}
                onChange={(e) => setNewRecipient({ ...newRecipient, role: e.target.value })}
                required
              />
              <select
                className={inputCls}
                value={newRecipient.channel}
                onChange={(e) =>
                  setNewRecipient({ ...newRecipient, channel: e.target.value as 'sms' | 'email' | 'whatsapp' })
                }
              >
                <option value="email">Email</option>
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp (real message)</option>
              </select>
              {newRecipient.channel === 'sms' || newRecipient.channel === 'whatsapp' ? (
                <input
                  className={inputCls}
                  placeholder="+919876543210"
                  value={newRecipient.phone_number}
                  onChange={(e) => setNewRecipient({ ...newRecipient, phone_number: e.target.value })}
                  required
                />
              ) : (
                <input
                  className={inputCls}
                  placeholder="recipient@example.invalid"
                  value={newRecipient.email}
                  onChange={(e) => setNewRecipient({ ...newRecipient, email: e.target.value })}
                  required
                />
              )}
              <select
                className={inputCls}
                value={newRecipient.district}
                onChange={(e) => setNewRecipient({ ...newRecipient, district: e.target.value })}
              >
                <option value="">All monitored districts</option>
                {TN_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add recipient
              </button>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Integration status</h3>
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-700" /> SMS
                  </span>
                  <span className={status.sms.configured ? 'text-emerald-700' : 'text-slate-600'}>
                    {status.sms.configured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-600">provider={status.sms.provider}</p>
                {status.sms.missing_env.length > 0 && (
                  <p className="mt-1 text-[10px] text-amber-700">Missing: {status.sms.missing_env.join(', ')}</p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    <Mail className="w-3.5 h-3.5 text-emerald-700" /> Email
                  </span>
                  <span className={status.email.configured ? 'text-emerald-700' : 'text-slate-600'}>
                    {status.email.configured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-600">provider={status.email.provider}</p>
                {status.email.missing_env.length > 0 && (
                  <p className="mt-1 text-[10px] text-amber-700">Missing: {status.email.missing_env.join(', ')}</p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex items-center gap-2 font-medium text-slate-900">
                  <Server className="w-3.5 h-3.5 text-emerald-700" /> Administration
                </div>
                <p className="text-slate-600">Admin token required: {status.admin_token_required ? 'Yes' : 'No'}</p>
                <p className="text-slate-600">Management available: {status.management_available ? 'Yes' : 'No'}</p>
              </div>
            </div>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Administrator access</h3>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">
                X-Admin-Token {settings.demo_mode ? '(not required in demo mode)' : '(required in production)'}
              </span>
              <input
                type="password"
                className={inputCls}
                value={adminToken}
                onChange={(e) => setAdminToken(e.target.value)}
                placeholder="Enter token for this session only"
                autoComplete="off"
              />
            </label>
            <p className="mt-2 text-[10px] text-slate-600">
              Tokens are sent as request headers and are never saved in the application database or browser storage.
            </p>
          </section>

          <section className={cardCls}>
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-700" /> Demo controls
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              Reset the SQLite demo dataset and synthetic imagery to the Tamil Nadu starting state.
            </p>
            <button
              disabled={demoResetting}
              onClick={handleDemoReset}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-900 disabled:opacity-50"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              {demoResetting ? 'Resetting…' : 'Reset demo dataset'}
            </button>
          </section>

          <div className="flex gap-2">
            <button
              disabled={saving}
              onClick={handleSave}
              className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
            <button
              disabled={resetting}
              onClick={handleReset}
              className="rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {resetting ? 'Resetting…' : 'Reset'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
