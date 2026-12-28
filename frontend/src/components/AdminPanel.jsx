import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Trash2,
  EyeOff,
  CheckCircle2,
  Lock,
  Download,
  Sparkles,
  Calendar,
  Bell,
  Check,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { api, socket } from '../api';

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '1y', label: '1 Year' },
  { id: 'all', label: 'All Time' },
];

export default function AdminPanel({ onRefresh }) {
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');
  const [range, setRange] = useState('1y');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'lost' | 'found'
  const [matchFilter, setMatchFilter] = useState('all'); // 'all' | 'matched' | 'perfect' | 'unmatched' | 'resolved'
  const [showFeedbackInbox, setShowFeedbackInbox] = useState(false);

  useEffect(() => {
    if (!unlocked) return;
    const onNewFeedback = () => loadOverview();
    socket.on('feedback:created', onNewFeedback);
    return () => socket.off('feedback:created', onNewFeedback);
  }, [unlocked, pin, range, fromDate, toDate]);

  async function loadOverview(activePin = pin, nextRange = range, nextFrom = fromDate, nextTo = toDate) {
    setError('');
    try {
      const params = { range: nextRange };
      if (nextFrom) params.from = nextFrom;
      if (nextTo) params.to = nextTo;
      const res = await api.adminOverview(activePin, params);
      setOverview(res);
      setUnlocked(true);
    } catch (err) {
      setError(err.message || 'Invalid PIN');
      setUnlocked(false);
    }
  }

  function handleRangeChange(nextRange) {
    setRange(nextRange);
    setFromDate('');
    setToDate('');
    loadOverview(pin, nextRange, '', '');
  }

  async function handleStatus(id, status) {
    await api.adminUpdateItem(id, status, pin);
    await loadOverview();
    onRefresh?.();
  }

  async function handleDelete(id) {
    await api.adminDeleteItem(id, pin);
    await loadOverview();
    onRefresh?.();
  }

  function handleDownloadExcel(exportItems) {
    if (!exportItems?.length) return;

    // Map each item ID to its exact Excel row number (Row 1 is header, data starts at Row 2)
    const rowMap = new Map();
    exportItems.forEach((item, idx) => {
      rowMap.set(item.id, idx + 2);
    });

    const rows = exportItems.map((item, idx) => {
      const excelRow = idx + 2;
      const match = item.bestMatch;
      const matchedExcelRow = match ? rowMap.get(match.id) : null;

      return {
        'Excel Row #': excelRow,
        'Item ID': item.id,
        'Type': item.type.toUpperCase(),
        'Title': item.title,
        'Category': item.category,
        'Location': item.location,
        'Date Reported': item.date_reported,
        'Status': item.status,
        'Posted By': item.contact_name,
        'Contact Info': item.contact_info,
        'Perfect Match?': match?.isPerfect ? 'YES' : 'NO',
        'Perfect Match Row #': match
          ? matchedExcelRow
            ? `Row ${matchedExcelRow}`
            : `Item ID #${match.id}`
          : '-',
        'Match Score (%)': match ? `${match.similarity}%` : '-',
        'Matched Item Title': match ? match.title : '-',
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 12 }, // Excel Row #
      { wch: 9 },  // Item ID
      { wch: 8 },  // Type
      { wch: 28 }, // Title
      { wch: 15 }, // Category
      { wch: 24 }, // Location
      { wch: 14 }, // Date
      { wch: 11 }, // Status
      { wch: 18 }, // Posted By
      { wch: 24 }, // Contact
      { wch: 15 }, // Perfect Match?
      { wch: 20 }, // Perfect Match Row #
      { wch: 15 }, // Match Score
      { wch: 28 }, // Matched Item Title
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'FindIt Records');

    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `FindIt_Campus_Report_${range}_${dateStamp}.xlsx`);
  }

  if (!unlocked) {
    return (
      <div className="glass-card-strong mx-auto max-w-md rounded-3xl p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/80 text-[#1E1917]">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-[#1E1917]">Admin Moderation Panel</h2>
        <p className="mt-1 text-xs text-[#6B5D57]">
          Enter your Administrator PIN to access campus analytics, moderation &amp; reports.
        </p>
        {error && <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOverview();
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="password"
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="flex-1 rounded-xl border border-white/60 bg-white/75 px-3 py-2 text-sm focus:border-[#DF5139] focus:outline-none"
          />
          <button
            type="submit"
            className="coral-gradient rounded-xl px-4 py-2 text-sm font-semibold text-white"
          >
            Unlock
          </button>
        </form>
      </div>
    );
  }

  const { todayStats, stats, items, claims, feedbacks = [] } = overview;

  async function handleMarkFeedbackRead(id) {
    await api.adminMarkFeedbackRead(id, pin);
    await loadOverview();
  }

  async function handleDeleteFeedback(id) {
    await api.adminDeleteFeedback(id, pin);
    await loadOverview();
  }

  const displayedItems = items.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (matchFilter === 'matched' && !item.bestMatch) return false;
    if (matchFilter === 'perfect' && !item.bestMatch?.isPerfect) return false;
    if (matchFilter === 'unmatched' && item.bestMatch) return false;
    if (matchFilter === 'resolved' && item.status !== 'resolved') return false;
    return true;
  });

  // Build row index lookup so the on-screen table also shows the exact Excel Row #
  const rowLookup = new Map();
  displayedItems.forEach((item, idx) => rowLookup.set(item.id, idx + 2));

  return (
    <div className="space-y-5">
      {/* Header + Excel Export */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div className="flex items-center gap-3">
          <div className="coral-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1E1917]">Admin Analytics &amp; Moderation</h2>
            <p className="text-xs text-[#6B5D57]">
              Daily activity, 1-year historical records &amp; Excel report export
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowFeedbackInbox((s) => !s)}
            className="relative inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 text-xs font-bold text-[#1E1917] transition hover:bg-white"
          >
            <Bell className="h-4 w-4 text-[#DF5139]" />
            Feedback ({feedbacks.length})
            {stats.unreadFeedback > 0 && (
              <span className="coral-gradient rounded-full px-2 py-0.5 text-[10px] font-bold text-white">
                {stats.unreadFeedback} New
              </span>
            )}
          </button>
          <button
            onClick={() => handleDownloadExcel(displayedItems)}
            disabled={displayedItems.length === 0}
            className="coral-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download Excel (.xlsx)
          </button>
          <button
            onClick={() => loadOverview()}
            className="rounded-full bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#1E1917] hover:bg-white"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Admin-Only Feedback Notification Inbox */}
      {showFeedbackInbox && (
        <div className="glass-card-strong space-y-3 rounded-3xl p-5">
          <div className="flex items-center justify-between border-b border-white/50 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#DF5139]" />
              <h3 className="text-sm font-bold text-[#1E1917]">
                Student Feedback Inbox ({feedbacks.length})
              </h3>
            </div>
            <button
              onClick={() => setShowFeedbackInbox(false)}
              className="text-xs font-semibold text-[#6B5D57] hover:text-[#1E1917]"
            >
              Close
            </button>
          </div>

          {feedbacks.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#6B5D57]">No feedback messages yet.</p>
          ) : (
            <div className="space-y-2.5">
              {feedbacks.map((fb) => (
                <div
                  key={fb.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                    fb.is_read === 0
                      ? 'border-[#EA6248]/40 bg-white/85'
                      : 'border-white/50 bg-white/55'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#1E1917]">{fb.sender_name}</span>
                      {fb.roll_no && (
                        <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-[#1E1917]">
                          {fb.roll_no}
                        </span>
                      )}
                      {fb.is_read === 0 && (
                        <span className="coral-gradient rounded-full px-2 py-0.5 text-[10px] font-bold text-white">
                          NEW
                        </span>
                      )}
                      <span className="text-[11px] text-[#6B5D57]">{fb.created_at}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#1E1917]">{fb.message}</p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {fb.is_read === 0 && (
                      <button
                        onClick={() => handleMarkFeedbackRead(fb.id)}
                        title="Mark as Read"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3 w-3" /> Read
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteFeedback(fb.id)}
                      title="Delete Feedback"
                      className="rounded-full bg-rose-100 p-1.5 text-rose-700 hover:bg-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Today's Live Snapshot */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5D57]">
            <span>Today&apos;s Lost Requests</span>
            <span className="rounded-full bg-white/70 px-2 py-0.5 font-semibold text-[#1E1917]">
              {todayStats.date}
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1917]">{todayStats.lost}</p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5D57]">
            <span>Today&apos;s Found Items</span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-800">
              Today
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1917]">{todayStats.found}</p>
        </div>

        <div className="coral-gradient rounded-2xl p-4 text-white">
          <div className="flex items-center justify-between text-xs text-white/85">
            <span>Today&apos;s Perfect Matches (≥70%)</span>
            <Sparkles className="h-4 w-4" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{todayStats.perfectMatches}</p>
        </div>
      </div>

      {/* Timeframe & Date Range Filter */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => handleRangeChange(r.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                range === r.id && !fromDate && !toDate
                  ? 'bg-[#1E1917] text-white'
                  : 'bg-white/70 text-[#1E1917] hover:bg-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOverview(pin, 'custom', fromDate, toDate);
          }}
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          <Calendar className="h-3.5 w-3.5 text-[#6B5D57]" />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-white/60 bg-white/75 px-2.5 py-1.5 text-xs text-[#1E1917]"
          />
          <span className="text-[#6B5D57]">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-white/60 bg-white/75 px-2.5 py-1.5 text-xs text-[#1E1917]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#1E1917] px-3 py-1.5 font-semibold text-white hover:bg-black"
          >
            Apply
          </button>
        </form>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        {[
          { label: 'Total Stored', val: stats.total },
          { label: 'Lost', val: stats.lost },
          { label: 'Found', val: stats.found },
          { label: 'Perfect Matches', val: stats.perfectMatches },
          { label: 'Resolved', val: stats.resolved },
          { label: 'Pending Claims', val: stats.pendingClaims },
        ].map((s) => (
          <div key={s.label} className="glass-card rounded-2xl p-3.5">
            <p className="text-[11px] text-[#6B5D57]">{s.label}</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-[#1E1917]">{s.val}</p>
          </div>
        ))}
      </div>

      {/* Items Table */}
      <div className="glass-card overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/40 px-5 py-3.5">
          <div>
            <span className="text-sm font-bold text-[#1E1917]">
              Stored Records ({displayedItems.length})
            </span>
            <p className="text-[11px] text-[#6B5D57]">
              Row # matches the exported Excel sheet
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Type Filter */}
            <div className="flex items-center gap-1 rounded-full bg-white/50 p-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'lost', label: 'Lost Only' },
                { id: 'found', label: 'Found Only' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTypeFilter(t.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    typeFilter === t.id
                      ? 'bg-[#1E1917] text-white'
                      : 'text-[#1E1917] hover:bg-white/80'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Match Filter */}
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-white/50 p-1">
              {[
                { id: 'all', label: 'All Matches' },
                { id: 'matched', label: 'Has Match' },
                { id: 'perfect', label: 'Perfect (≥70%)' },
                { id: 'unmatched', label: 'No Match' },
                { id: 'resolved', label: 'Resolved' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMatchFilter(m.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    matchFilter === m.id
                      ? 'coral-gradient text-white'
                      : 'text-[#1E1917] hover:bg-white/80'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/40 text-[#6B5D57]">
              <tr>
                <th className="px-4 py-2.5">Row #</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Perfect Match</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/30">
              {displayedItems.map((item, idx) => {
                const rowNum = idx + 2;
                const match = item.bestMatch;
                const matchRow = match ? rowLookup.get(match.id) : null;
                return (
                  <tr key={item.id} className="hover:bg-white/40">
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#6B5D57]">#{rowNum}</td>
                    <td className="px-4 py-2.5 font-bold uppercase text-[#1E1917]">{item.type}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#1E1917]">{item.title}</td>
                    <td className="px-4 py-2.5 text-[#6B5D57]">{item.date_reported}</td>
                    <td className="px-4 py-2.5">
                      {match ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                            match.isPerfect
                              ? 'bg-emerald-500/20 text-emerald-900'
                              : 'bg-amber-500/20 text-amber-900'
                          }`}
                        >
                          {matchRow ? `Row #${matchRow}` : `ID #${match.id}`} · {match.similarity}%
                        </span>
                      ) : (
                        <span className="text-[#6B5D57]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full bg-white/75 px-2.5 py-0.5 font-semibold text-[#1E1917]">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => handleStatus(item.id, 'resolved')}
                          title="Mark Resolved"
                          className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-500/15"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleStatus(item.id, item.status === 'hidden' ? 'open' : 'hidden')}
                          title="Hide / Unhide"
                          className="rounded-lg p-1 text-amber-700 hover:bg-amber-500/15"
                        >
                          <EyeOff className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          title="Delete"
                          className="rounded-lg p-1 text-rose-700 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Claims Summary */}
      {claims.length > 0 && (
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-bold text-[#1E1917]">Recent Claims ({claims.length})</h3>
          <div className="space-y-2 text-xs">
            {claims.map((c) => (
              <div key={c.id} className="flex justify-between rounded-xl bg-white/60 p-3">
                <span className="text-[#1E1917]">
                  <strong>{c.claimant_name}</strong> claimed <strong>{c.item_title}</strong> — &ldquo;{c.answer}&rdquo;
                </span>
                <span className="font-bold uppercase text-[#C6402C]">{c.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
