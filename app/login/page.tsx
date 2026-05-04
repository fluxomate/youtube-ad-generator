'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.push('/');
    router.refresh();
  }

  async function handleMagicLink() {
    setError(null);
    setInfo(null);
    if (!email) {
      setError('Enter your email first.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setInfo('Magic link sent — check your inbox.');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,rgba(255,115,0,0.10),transparent_70%)] pointer-events-none" />
      <div className="w-full max-w-md relative">
        <div className="bg-surface rounded-2xl border border-border shadow-lg p-8">
          <div className="text-center mb-8">
            <p className="label-eyebrow mb-2">Internal Tool</p>
            <h1 className="font-display text-heading-lg">
              Ad <em className="text-primary not-italic">Generator</em>
            </h1>
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold tracking-wider uppercase text-txt-tertiary mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 bg-surface-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary text-sm text-txt-primary placeholder:text-txt-tertiary"
                placeholder="you@company.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold tracking-wider uppercase text-txt-tertiary mb-2">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 bg-surface-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary text-sm text-txt-primary placeholder:text-txt-tertiary"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="text-sm text-health-red bg-[rgba(248,113,113,0.10)] border border-[rgba(248,113,113,0.30)] px-3 py-2 rounded-lg">
                {error}
              </div>
            )}
            {info && (
              <div className="text-sm text-health-green bg-[rgba(52,211,153,0.10)] border border-[rgba(52,211,153,0.30)] px-3 py-2 rounded-lg">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-white py-2.5 rounded-lg font-semibold text-sm hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-glow"
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={handleMagicLink}
              disabled={loading}
              className="w-full text-xs text-txt-secondary hover:text-txt-primary transition-colors"
            >
              or send me a magic link
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
