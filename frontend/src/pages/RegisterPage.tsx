import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerAsAdmin, setRegisterAsAdmin] = useState(false);
  const [adminSecret, setAdminSecret] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await register({
        name,
        email,
        password,
        ...(registerAsAdmin ? { role: 'admin' as const, adminSecret } : {})
      });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-8 sm:py-12">
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="h-1.5 w-full bg-bms-crimson" />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-bms-ink">Create your account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Book concerts, conferences, sports, and theatre.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-bms-ink">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alice Johnson"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-bms-ink">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@example.com"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-bms-ink">
                Password (min 6 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={registerAsAdmin}
                  onChange={(e) => setRegisterAsAdmin(e.target.checked)}
                  className="rounded border-slate-300 accent-bms-crimson"
                />
                Register as Admin (requires invite secret)
              </label>
              {registerAsAdmin && (
                <input
                  type="password"
                  value={adminSecret}
                  onChange={(e) => setAdminSecret(e.target.value)}
                  placeholder="Admin invite secret"
                  required
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
                />
              )}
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
              {submitting ? 'Creating account...' : 'Register'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-bms-crimson hover:text-bms-crimson-hover">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
