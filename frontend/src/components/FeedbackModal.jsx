import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, MessageSquareHeart, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

export default function FeedbackModal({ user, onClose }) {
  const [form, setForm] = useState({
    sender_name: user?.name || '',
    roll_no: user?.roll_no || '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.submitFeedback(form);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to send feedback.');
    } finally {
      setSubmitting(false);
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

        {sent ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h3 className="mt-3 text-lg font-bold text-[#1E1917]">Feedback Sent!</h3>
            <p className="mt-1 text-xs text-[#6B5D57]">
              Thank you for helping improve our Campus Lost &amp; Found portal. Only the Admin can read your message.
            </p>
            <button
              onClick={onClose}
              className="coral-gradient mt-4 rounded-full px-5 py-2 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-3">
              <div className="coral-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-white">
                <MessageSquareHeart className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1E1917]">Send Feedback to Admin</h2>
                <p className="text-xs text-[#6B5D57]">
                  Share suggestions, report bugs, or request campus improvements privately.
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Your Name (Optional)"
                  value={form.sender_name}
                  onChange={(e) => setForm({ ...form, sender_name: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Roll No (Optional)"
                  value={form.roll_no}
                  onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm uppercase focus:border-[#DF5139] focus:outline-none"
                />
              </div>

              <textarea
                rows={4}
                required
                placeholder="Write your feedback or suggestion here..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
              />

              <button
                type="submit"
                disabled={submitting}
                className="coral-gradient w-full rounded-xl py-2.5 text-sm font-bold text-white shadow-sm disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send Feedback'}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
