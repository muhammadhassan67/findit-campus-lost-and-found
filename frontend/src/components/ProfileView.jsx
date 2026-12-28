import { useEffect, useState } from 'react';
import {
  User,
  LogOut,
  CheckCircle2,
  Trash2,
  Plus,
  Flame,
  Eye,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { api } from '../api';

export default function ProfileView({
  user,
  campusStats,
  onLogout,
  onOpenLost,
  onOpenFound,
  onOpenMap,
  onSelectItem,
  onRefreshFeed,
}) {
  const [myItems, setMyItems] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadMyPosts() {
    setLoading(true);
    try {
      const data = await api.getMyItems();
      setMyItems(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) loadMyPosts();
  }, [user]);

  async function handleMarkDone(id) {
    await api.markItemDone(id);
    await loadMyPosts();
    onRefreshFeed?.();
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this post permanently?')) return;
    await api.deleteOwnItem(id);
    await loadMyPosts();
    onRefreshFeed?.();
  }

  return (
    <div className="space-y-5">
      {/* Student Profile Header */}
      <div className="coral-gradient glass-shine flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-white backdrop-blur-md">
            <User className="h-7 w-7" />
          </div>
          <div>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase">
              {user.roll_no}
            </span>
            <h2 className="mt-1 text-2xl font-bold">{user.name}</h2>
            <p className="text-xs text-white/85">Private Contact: {user.contact_info}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenLost}
            className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1E1917] shadow-sm hover:bg-[#F7EFE8]"
          >
            + Report Lost
          </button>
          <button
            onClick={onOpenFound}
            className="rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            <Plus className="mr-1 inline h-3.5 w-3.5" /> Report Found
          </button>
          <button
            onClick={onOpenMap}
            className="rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            <Flame className="mr-1 inline h-3.5 w-3.5" /> Heatmap
          </button>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-4 py-2 text-xs font-semibold text-white hover:bg-black/50"
          >
            <LogOut className="h-3.5 w-3.5" /> Log Out
          </button>
        </div>
      </div>

      {/* Campus Overview Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-xs text-[#6B5D57]">
            <Layers className="h-3.5 w-3.5" /> Total Campus Posts
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#1E1917]">{campusStats.total}</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-xs text-[#6B5D57]">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600" /> Campus Lost Requests
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#1E1917]">{campusStats.lost}</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-xs text-[#6B5D57]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Campus Found Reports
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#1E1917]">{campusStats.found}</p>
        </div>
      </div>

      {/* Student's Own Posts */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="mb-4 text-base font-bold text-[#1E1917]">
          My Lost &amp; Found Posts ({myItems.length})
        </h3>

        {loading ? (
          <p className="py-8 text-center text-xs text-[#6B5D57]">Loading your posts...</p>
        ) : myItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#6B5D57]">
            You haven&apos;t posted any Lost or Found items yet.
          </p>
        ) : (
          <div className="space-y-3">
            {myItems.map((item) => {
              const isDone = item.status === 'done' || item.status === 'resolved';
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          item.type === 'lost' ? 'bg-[#1E1917] text-white' : 'coral-gradient text-white'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isDone ? 'Done (Returned)' : 'Pending / Open'}
                      </span>
                      <span className="text-[11px] text-[#6B5D57]">{item.date_reported}</span>
                    </div>
                    <h4 className="mt-1 truncate text-sm font-bold text-[#1E1917]">{item.title}</h4>
                    <p className="truncate text-xs text-[#6B5D57]">{item.location}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => onSelectItem(item.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1917] shadow-xs hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" /> View / Edit
                    </button>
                    {!isDone && (
                      <button
                        onClick={() => handleMarkDone(item.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Done
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
