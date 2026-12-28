import { useState } from 'react';
import { Upload, Sparkles, Loader2, ArrowLeft, CheckCircle2, ScanText, MapPin } from 'lucide-react';
import { compressImage, generateItemEmbedding } from '../utils/clip';
import { extractTextFromImage } from '../utils/ocr';
import { api } from '../api';

const CATEGORIES = ['Electronics', 'Documents/ID', 'Accessories', 'Books', 'Keys', 'Bags', 'Other'];
const CAMPUS_BLOCKS = [
  'Central Library',
  'CS Block',
  'Main Cafeteria',
  'Admin Block',
  'Sports Ground',
  'Auditorium',
  'Parking Area',
];

export default function ItemForm({ type, user, onOpenAuth, onCancel, onSuccess }) {
  const isLost = type === 'lost';

  const [form, setForm] = useState({
    title: '',
    category: 'Electronics',
    description: '',
    location: '',
    date_reported: new Date().toISOString().slice(0, 10),
    verification_question: '',
  });
  const [imageData, setImageData] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 512);
      setImageData(compressed);
    } catch {
      setError('Could not process image. Please try another photo.');
    }
  }

  async function handleRunOcr() {
    if (!imageData) return;
    setOcrRunning(true);
    setOcrProgress(0);
    setError('');
    try {
      const extracted = await extractTextFromImage(imageData, setOcrProgress);
      if (!extracted) {
        setError('No readable text detected in this photo.');
      } else {
        setForm((prev) => ({
          ...prev,
          description: prev.description
            ? `${prev.description}\n[OCR Text]: ${extracted}`
            : `[OCR Text]: ${extracted}`,
        }));
      }
    } catch {
      setError('OCR scan failed. You can still type the description manually.');
    } finally {
      setOcrRunning(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!isLost && !imageData) {
      setError('Please upload a photo of the found item so AI can match it visually.');
      return;
    }

    setSubmitting(true);
    try {
      setStatusMsg('Analyzing photo & description...');
      let embedding = null;
      try {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('AI timeout')), 12000)
        );
        embedding = await Promise.race([
          generateItemEmbedding({
            imageDataUrl: imageData || null,
            text: `${form.title} ${form.category} ${form.description}`,
          }),
          timeoutPromise,
        ]);
      } catch (aiErr) {
        console.warn('Fast fallback matching used:', aiErr);
      }

      setStatusMsg('Saving item & checking for matches...');
      const result = await api.createItem({
        ...form,
        type,
        image_data: imageData,
        embedding,
      });

      onSuccess(result);
    } catch (err) {
      setError(err.message || 'Failed to submit item.');
    } finally {
      setSubmitting(false);
      setStatusMsg('');
    }
  }

  return (
    <div className="glass-card-strong mx-auto max-w-2xl rounded-3xl p-6">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-[#1E1917] transition hover:bg-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Feed
      </button>

      <div className="mb-6">
        <span
          className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
            isLost ? 'bg-[#1E1917] text-white' : 'coral-gradient text-white'
          }`}
        >
          {isLost ? 'Lost Item Request' : 'Found Item Report'}
        </span>
        <h2 className="mt-2 text-2xl font-bold text-[#1E1917]">
          {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
        </h2>
        <p className="mt-1 text-sm text-[#6B5D57]">
          {isLost
            ? 'Describe what you lost (and upload a photo if you have one). Our smart system will automatically scan found items for matches.'
            : 'Upload a photo of what you found and set a verification question so only the real owner can claim it.'}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Item Title *</label>
            <input
              type="text"
              required
              placeholder={isLost ? 'e.g. Black Leather Wallet' : 'e.g. Blue HP Laptop Bag'}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Category *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {isLost ? 'Last Seen Location / Block *' : 'Found Location / Block *'}
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Central Library"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Date *</label>
            <input
              type="date"
              required
              value={form.date_reported}
              onChange={(e) => setForm({ ...form, date_reported: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
            />
          </div>
        </div>

        {/* Quick Campus Block Chips for Heatmap Grouping */}
        <div>
          <span className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#6B5D57]">
            <MapPin className="h-3.5 w-3.5 text-[#DF5139]" /> Quick Campus Block (updates Heatmap):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CAMPUS_BLOCKS.map((block) => (
              <button
                key={block}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, location: block }))}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  form.location === block
                    ? 'bg-[#1E1917] text-white'
                    : 'bg-white/70 text-[#1E1917] hover:bg-white'
                }`}
              >
                {block}
              </button>
            ))}
          </div>
        </div>

        {/* Photo + Offline OCR */}
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="block text-sm font-medium text-slate-700">
              Photo {isLost ? '(Optional)' : '(Required for Visual Match) *'}
            </label>
            {imageData && (
              <button
                type="button"
                onClick={handleRunOcr}
                disabled={ocrRunning}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1E1917] px-3 py-1 text-xs font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {ocrRunning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Scanning {ocrProgress}%
                  </>
                ) : (
                  <>
                    <ScanText className="h-3.5 w-3.5" /> Auto-Read ID / Text
                  </>
                )}
              </button>
            )}
          </div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white/60 p-4 text-center transition hover:border-[#DF5139]">
            {imageData ? (
              <div className="flex flex-col items-center gap-2">
                <img src={imageData} alt="Preview" className="h-36 rounded-lg object-cover shadow-sm" />
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Photo ready (click to change)
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 text-slate-500">
                <Upload className="h-6 w-6 text-slate-400" />
                <span className="text-sm font-medium">Click to upload or take photo</span>
                <span className="text-xs text-slate-400">Supports smart visual matching &amp; ID text reading</span>
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            placeholder="Color, brand, stickers, or click 'Auto-Read ID / Text' above to auto-fill..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
          />
        </div>

        {!isLost && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <label className="mb-1 block text-sm font-semibold text-amber-900">
              Claim Verification Question (Recommended)
            </label>
            <p className="mb-2 text-xs text-amber-700">
              Ask a detail only the real owner knows (e.g. &ldquo;What is the lockscreen wallpaper?&rdquo; or &ldquo;Which ID card is inside?&rdquo;).
            </p>
            <input
              type="text"
              placeholder="e.g. Wallet ke andar kis naam ka student card hai?"
              value={form.verification_question}
              onChange={(e) => setForm({ ...form, verification_question: e.target.value })}
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        {user ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
            Posting as <strong>{user.name} ({user.roll_no})</strong>. Your private contact stays hidden until you verify &amp; approve a claim.
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <span>Please log in to your Student Profile before submitting.</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="coral-gradient rounded-full px-3 py-1 font-bold text-white"
            >
              Log In / Sign Up
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm font-medium text-[#C6402C]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {statusMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
            isLost ? 'bg-[#1E1917] hover:bg-black' : 'coral-gradient hover:opacity-95'
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing &amp; Saving...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {isLost ? 'Submit Lost Request & Find Matches' : 'Post Found Item & Notify Owner'}
            </>
          )}
        </button>
      </form>
    </div>
  );
}
