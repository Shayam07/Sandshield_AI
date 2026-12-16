import React, { useState } from 'react';
import { Compass, ShieldAlert, Mail, Lock, User as UserIcon, ArrowRight, PlayCircle } from 'lucide-react';
import { api } from '../api/client';
import type { AuthUser } from '../types';

interface AuthPageProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must have at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.register({ name: name.trim(), email: email.trim(), password });
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the request.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-900 text-white p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">SandShield AI</div>
            <div className="text-[11px] font-mono text-emerald-200">INNOVATHON 2026</div>
          </div>
        </div>
        <div className="space-y-5 max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            Find and review possible illegal river sand mining in Tamil Nadu.
          </h1>
          <p className="text-sm text-emerald-100/90 leading-relaxed">
            Check flagged sites on the map, compare satellite images, and send alerts after a human review.
            Every finding needs an authorized person to verify it.
          </p>
          <div className="space-y-2.5 text-sm text-emerald-50">
            <div className="flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-emerald-300" /> Guided tour inside the app
            </div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-300" /> Alerts go out only after approval
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-300" /> WhatsApp, SMS and email notice channels
            </div>
          </div>
        </div>
        <div className="text-[11px] text-emerald-200/80">v1.0.0 · Synthetic demonstration data</div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900">SandShield AI</div>
              <div className="text-[11px] font-mono text-emerald-700">INNOVATHON 2026</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
              {(['login', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setError(null);
                  }}
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                    mode === m ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m === 'login' ? 'Log in' : 'Sign up'}
                </button>
              ))}
            </div>

            <h2 className="text-lg font-semibold text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-xs text-slate-600 mt-1 mb-5">
              {mode === 'login'
                ? 'Log in to open the surveillance console.'
                : 'Sign up to start reviewing flagged river sites.'}
            </p>

            <form onSubmit={submit} className="space-y-3.5">
              {mode === 'signup' && (
                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-600 mb-1">Full name</span>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      className={`${inputCls} pl-9`}
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      required
                    />
                  </div>
                </label>
              )}
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Email</span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    className={`${inputCls} pl-9`}
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-600 mb-1">Password</span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    className={`${inputCls} pl-9`}
                    type="password"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                </div>
              </label>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2.5 text-sm font-semibold transition-colors"
              >
                {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
                {!busy && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-600">
              {mode === 'login' ? (
                <>
                  New to SandShield AI?{' '}
                  <button
                    type="button"
                    className="font-semibold text-emerald-700 hover:underline"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="font-semibold text-emerald-700 hover:underline"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                  >
                    Log in
                  </button>
                </>
              )}
            </p>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-500 leading-relaxed">
            Detections flag potentially suspicious changes only. Authorized human verification is mandatory.
          </p>
        </div>
      </div>
    </div>
  );
};
