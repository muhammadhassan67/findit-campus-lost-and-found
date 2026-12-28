import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Sparkles,
  MapPin,
  Calendar,
  User,
  CheckCircle,
  XCircle,
  HelpCircle,
  ImageOff,
  Lock,
  ShieldCheck,
  Pencil,
  Trash2,
} from 'lucide-react';
import { api } from '../api';

const CATEGORIES = ['Electronics', 'Documents/ID', 'Accessories', 'Books', 'Keys', 'Bags', 'Other'];

export default function ItemDetailModal({ itemId, onClose, onSelectMatch, onRefresh }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claimForm, setClaimForm] = useState({ claimant_name: '', claimant_contact: '', answer: '' });
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimMsg, setClaimMsg] = useState('');
  const [finderPinInput, setFinderPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    category: 'Electronics',
    location: '',
    description: '',
    verification_question: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  async function loadDetail(overridePin = null) {
    setLoading(true);
    setPinError('');
    try {
      const savedPin = overridePin ?? localStorage.getItem(`findit_pin_${itemId}`) ?? '';
      const savedClaimToken = localStorage.getItem(`findit_claim_${itemId}`) ?? '';
      const res = await api.getItemDetail(itemId, {
        finderPin: savedPin,
        claimToken: savedClaimToken,
      });
      setData(res);
      if (overridePin && !res.isAuthorizedFinder) {
        setPinError('Incorrect Secret PIN for this post.');
      } else if (overridePin && res.isAuthorizedFinder) {
        localStorage.setItem(`findit_pin_${itemId}`, overridePin);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (itemId) {
      setFinderPinInput('');
      setClaimMsg('');
      setEditing(false);
      loadDetail();
    }
  }, [itemId]);

  function startEditing() {
    if (!data?.item) return;
    setEditForm({
      title: data.item.title || '',
      category: data.item.category || 'Electronics',
      location: data.item.location || '',
      description: data.item.description || '',
      verification_question: data.item.verification_question || '',
    });
    setEditing(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    const activePin = finderPinInput || localStorage.getItem(`findit_pin_${itemId}`) || '';
    setSavingEdit(true);
    try {
      await api.updateOwnItem(itemId, editForm, activePin);
      setEditing(false);
      await loadDetail(activePin);
      onRefresh?.();
    } catch (err) {
      setPinError(err.message || 'Could not update post.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleMarkDone() {
    const activePin = finderPinInput || localStorage.getItem(`findit_pin_${itemId}`) || '';
    try {
      await api.markItemDone(itemId, activePin);
      await loadDetail(activePin);
      onRefresh?.();
    } catch (err) {
      setPinError(err.message || 'Could not mark as Done.');
    }
  }

  async function handleDeleteOwnPost() {
    if (!window.confirm('Are you sure you want to permanently delete this post?')) return;
    const activePin = finderPinInput || localStorage.getItem(`findit_pin_${itemId}`) || '';
    try {
      await api.deleteOwnItem(itemId, activePin);
      localStorage.removeItem(`findit_pin_${itemId}`);
      onRefresh?.();
      onClose();
    } catch (err) {
      setPinError(err.message || 'Could not delete post.');
    }
  }

  async function handleClaimSubmit(e) {
    e.preventDefault();
    setClaimSubmitting(true);
    setClaimMsg('');
    try {
      const created = await api.submitClaim(itemId, claimForm);
      if (created?.claim_token) {
        localStorage.setItem(`findit_claim_${itemId}`, created.claim_token);
      }
      setClaimForm({ claimant_name: '', claimant_contact: '', answer: '' });
      setClaimMsg(
        'Proof submitted! Your contact & proof are sent privately. Once the Finder approves, their contact will appear here.'
      );
      await loadDetail();
      onRefresh?.();
    } catch (err) {
      setClaimMsg(err.message);
    } finally {
      setClaimSubmitting(false);
    }
  }

  async function handleClaimDecision(claimId, status) {
    const activePin = finderPinInput || localStorage.getItem(`findit_pin_${itemId}`) || '';
    try {
      await api.updateClaimStatus(claimId, status, activePin);
      await loadDetail(activePin);
      onRefresh?.();
    } catch (err) {
      setPinError(err.message || 'Unable to update claim');
    }
  }

  if (!itemId) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1917]/55 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="glass-card-strong relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-white/70 hover:text-slate-800"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !data ? (
          <div className="py-12 text-center text-sm text-slate-600">Loading item details &amp; AI matches...</div>
        ) : (
          <div className="space-y-6">
            {/* Top Item Summary */}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/40">
                {data.item.image_data ? (
                  <img
                    src={data.item.image_data}
                    alt={data.item.title}
                    className="h-64 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center text-slate-400">
                    <ImageOff className="h-10 w-10" />
                    <span className="mt-2 text-xs">No photo uploaded</span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      data.item.type === 'lost' ? 'bg-[#1E1917] text-white' : 'coral-gradient text-white'
                    }`}
                  >
                    {data.item.type}
                  </span>
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {data.item.category}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      data.item.status === 'resolved' || data.item.status === 'done'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {data.item.status === 'done' || data.item.status === 'resolved' ? 'Done' : 'Pending'}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-[#1E1917]">{data.item.title}</h3>
                <p className="text-sm text-[#6B5D57]">{data.item.description || 'No additional description.'}</p>

                <div className="space-y-1.5 pt-2 text-xs text-[#1E1917]">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#DF5139]" />
                    <span><strong>Location:</strong> {data.item.location}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#DF5139]" />
                    <span><strong>Date:</strong> {data.item.date_reported}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-[#DF5139]" />
                    <span><strong>Posted by:</strong> {data.item.contact_name}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg bg-white/70 px-2.5 py-1.5 text-[11px] text-[#6B5D57]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#C6402C]" />
                    <span>Contact details are hidden for privacy until a claim is verified &amp; approved.</span>
                  </div>

                  {/* Poster Edit / Mark Done / Delete Controls when authorized */}
                  {data.isAuthorizedFinder && !editing && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {data.item.status !== 'done' && data.item.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={handleMarkDone}
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Mark as Done
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={startEditing}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1E1917] px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit Post
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteOwnPost}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Post
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Edit Form for Authorized Poster */}
            {editing && (
              <form onSubmit={handleSaveEdit} className="space-y-3 rounded-2xl border border-slate-200 bg-white/80 p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#1E1917]">Edit Post Details</h4>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="text-xs font-semibold text-[#6B5D57] hover:text-[#1E1917]"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Title"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Location / Block"
                  value={editForm.location}
                  onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Description"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
                {data.item.type === 'found' && (
                  <input
                    type="text"
                    placeholder="Verification Question"
                    value={editForm.verification_question}
                    onChange={(e) => setEditForm({ ...editForm, verification_question: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                )}
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="coral-gradient rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            )}

            {/* Revealed Contact Box ONLY for the Approved Claimant */}
            {data.approvedContact && (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  Claim Approved! Verified Contact Details:
                </div>
                <p className="mt-1 text-sm font-semibold text-emerald-800">
                  {data.item.contact_name} — {data.approvedContact}
                </p>
              </div>
            )}

            {/* AI Match Suggestions */}
            <div className="rounded-2xl border border-white/60 bg-white/50 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#DF5139]" />
                <h4 className="text-sm font-bold text-[#1E1917]">
                  AI Suggested Matches ({data.matches.length})
                </h4>
              </div>

              {data.matches.length === 0 ? (
                <p className="text-xs text-[#6B5D57]">
                  No strong opposite-type matches found yet. You will get a real-time alert when a match is posted!
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.matches.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelectMatch(m.id)}
                      className="flex items-center gap-3 rounded-xl border border-white/70 bg-white/80 p-2.5 text-left transition hover:bg-white hover:shadow-sm"
                    >
                      {m.image_data ? (
                        <img src={m.image_data} alt={m.title} className="h-14 w-14 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <ImageOff className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#1E1917]">{m.title}</span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                              m.similarity >= 70
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {m.similarity}% Match
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#6B5D57]">{m.location}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Claim Verification Section */}
            <div className="rounded-2xl border border-white/60 bg-white/50 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#1E1917]" />
                  <h4 className="text-sm font-bold text-[#1E1917]">
                    Claim &amp; Ownership Verification
                  </h4>
                </div>
                {data.isAuthorizedFinder && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Finder Mode Unlocked
                  </span>
                )}
              </div>

              {data.item.status !== 'resolved' && data.item.status !== 'done' && (
                <form onSubmit={handleClaimSubmit} className="mb-4 space-y-3 rounded-xl bg-white/70 p-3.5">
                  {data.item.verification_question && (
                    <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                      <strong>Verification Question:</strong> {data.item.verification_question}
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Your Name"
                      value={claimForm.claimant_name}
                      onChange={(e) => setClaimForm({ ...claimForm, claimant_name: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Your Contact (Visible only to Finder)"
                      value={claimForm.claimant_contact}
                      onChange={(e) => setClaimForm({ ...claimForm, claimant_contact: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder={
                      data.item.verification_question
                        ? 'Your answer / proof for the verification question...'
                        : 'Describe proof of ownership (unique marks, contents, wallpaper, etc.)...'
                    }
                    value={claimForm.answer}
                    onChange={(e) => setClaimForm({ ...claimForm, answer: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={claimSubmitting}
                    className="coral-gradient rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {claimSubmitting ? 'Submitting...' : 'Submit Proof & Claim'}
                  </button>
                  {claimMsg && <p className="text-xs font-medium text-emerald-800">{claimMsg}</p>}
                </form>
              )}

              {/* Poster/Finder PIN Unlock Box (always available so poster can Edit/Delete or approve claims) */}
              {!data.isAuthorizedFinder && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                  <span className="font-medium text-amber-950">
                    Posted this item? Enter your Secret PIN to Edit, Delete, or Approve claims:
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      placeholder="Secret PIN"
                      value={finderPinInput}
                      onChange={(e) => setFinderPinInput(e.target.value)}
                      className="w-28 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => loadDetail(finderPinInput)}
                      className="rounded-lg bg-[#1E1917] px-3 py-1 font-semibold text-white"
                    >
                      Verify PIN
                    </button>
                  </div>
                  {pinError && <p className="w-full text-[11px] font-semibold text-rose-700">{pinError}</p>}
                </div>
              )}

              {/* Submitted Claims List */}
              {data.claims.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase text-[#6B5D57]">
                    Submitted Claims ({data.claims.length})
                  </p>
                  {data.claims.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/70 bg-white/80 p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1E1917]">
                          {c.claimant_name}
                          {c.claimant_contact ? ` (${c.claimant_contact})` : ''}
                          {c.is_mine && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] text-indigo-700">
                              Your Claim
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[#6B5D57]">
                          <strong>Proof / Answer:</strong>{' '}
                          {data.isAuthorizedFinder || c.is_mine ? c.answer : '🔒 Hidden (visible to Finder only)'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {c.status === 'pending' && data.isAuthorizedFinder ? (
                          <>
                            <button
                              onClick={() => handleClaimDecision(c.id, 'approved')}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              onClick={() => handleClaimDecision(c.id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-200"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                              c.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : c.status === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {c.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
