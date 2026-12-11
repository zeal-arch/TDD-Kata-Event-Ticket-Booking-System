import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setEmail('admin@dummy.com');
    setPassword('admin@dummy.com');
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-8 sm:py-12">
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="h-1.5 w-full bg-bms-crimson" />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-bms-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to browse and book upcoming events.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-bms-ink">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-bms-ink">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-bms-crimson px-4 py-2.5 text-sm font-semibold text-white hover:bg-bms-crimson-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Log in'}
            </button>
          </form>

          <div className="mt-5 rounded-lg border border-slate-200 bg-bms-surface p-3.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Demo Admin: <code className="font-semibold text-bms-ink">admin@dummy.com</code> /{' '}
                <code className="font-semibold text-bms-ink">admin@dummy.com</code>
              </span>
              <button
                type="button"
                onClick={fillDemoAdmin}
                className="font-semibold text-bms-crimson hover:text-bms-crimson-hover cursor-pointer"
              >
                Fill
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New here?{' '}
            <Link to="/register" className="font-semibold text-bms-crimson hover:text-bms-crimson-hover">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
