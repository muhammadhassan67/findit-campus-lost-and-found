import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, UserCheck, Lock, LogIn } from 'lucide-react';
import { api } from '../api';

export default function AuthModal({ onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [form, setForm] = useState({
    name: '',
    roll_no: '',
    contact_info: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await api.signup(form)
          : await api.login({ roll_no: form.roll_no, password: form.password });

      localStorage.setItem('findit_token', res.token);
      onAuthSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1917]/60 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="glass-card-strong relative w-full max-w-md rounded-3xl p-6"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-white/70"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 text-center">
          <div className="coral-gradient mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white">
            {mode === 'login' ? <LogIn className="h-5 w-5" /> : <UserCheck className="h-5 w-5" />}
          </div>
          <h2 className="text-xl font-bold text-[#1E1917]">
            {mode === 'login' ? 'Student Login' : 'Create Student Profile'}
          </h2>
          <p className="mt-1 text-xs text-[#6B5D57]">
            {mode === 'login'
              ? 'Log in to manage your Lost & Found posts, verify claims, and mark items Done.'
              : 'Sign up once with your Roll Number. Your contact stays hidden until you approve a claim.'}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-full bg-white/60 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-full py-1.5 text-xs font-bold transition ${
              mode === 'login' ? 'bg-[#1E1917] text-white' : 'text-[#1E1917]'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`rounded-full py-1.5 text-xs font-bold transition ${
              mode === 'signup' ? 'coral-gradient text-white' : 'text-[#1E1917]'
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Ayesha Masood"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">University Roll Number *</label>
            <input
              type="text"
              required
              placeholder="e.g. BSSE-22-014"
              value={form.roll_no}
              onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm uppercase focus:border-[#DF5139] focus:outline-none"
            />
          </div>

          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Private Contact (Phone / WhatsApp / Email) *
              </label>
              <input
                type="text"
                required
                placeholder="Hidden from public until you approve a claim"
                value={form.contact_info}
                onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
              />
              <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-800">
                <Lock className="h-3 w-3" /> Never shown publicly for your privacy.
              </p>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Password *</label>
            <input
              type="password"
              required
              minLength={4}
              placeholder="Min 4 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="coral-gradient mt-2 w-full rounded-xl py-2.5 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account & Log In'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}
