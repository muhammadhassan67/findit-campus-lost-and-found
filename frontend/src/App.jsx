import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  MapPin,
  Calendar,
  Sparkles,
  ImageOff,
  BellRing,
  ArrowUpRight,
  Plus,
  Layers,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import Navbar from './components/Navbar';
import ItemForm from './components/ItemForm';
import ItemDetailModal from './components/ItemDetailModal';
import AdminPanel from './components/AdminPanel';
import CampusHeatmap from './components/CampusHeatmap';
import TiltCard from './components/TiltCard';
import AuthModal from './components/AuthModal';
import ProfileView from './components/ProfileView';
import FeedbackModal from './components/FeedbackModal';
import { api, socket } from './api';
import { preloadClipModels } from './utils/clip';

const CATEGORIES = ['All', 'Electronics', 'Documents/ID', 'Accessories', 'Books', 'Keys', 'Bags', 'Other'];

export default function App() {
  const [view, setView] = useState('feed'); // 'feed' | 'map' | 'profile' | 'post-lost' | 'post-found' | 'admin'
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [realtimeAlert, setRealtimeAlert] = useState(null);
  const [alertsCount, setAlertsCount] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('findit_token');
    if (token) {
      api.me().then((res) => setUser(res.user)).catch(() => localStorage.removeItem('findit_token'));
    }
    const timer = setTimeout(() => preloadClipModels(), 1500);
    return () => clearTimeout(timer);
  }, []);

  function openProtectedView(targetView) {
    if (!user) {
      setShowAuthModal(true);
    } else {
      setView(targetView);
    }
  }

  function handleLogout() {
    localStorage.removeItem('findit_token');
    setUser(null);
    setView('feed');
  }

  async function loadItems() {
    setLoading(true);
    try {
      const params = {};
      if (typeFilter !== 'all') params.type = typeFilter;
      if (categoryFilter !== 'All') params.category = categoryFilter;
      if (search.trim()) params.search = search.trim();
      const data = await api.getItems(params);
      setItems(data);
    } catch (err) {
      console.error('Failed to load items:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, [typeFilter, categoryFilter]);

  useEffect(() => {
    socket.on('item:created', () => loadItems());
    socket.on('item:updated', () => loadItems());
    socket.on('item:deleted', () => loadItems());
    socket.on('match:found', (payload) => {
      setAlertsCount((c) => c + 1);
      setRealtimeAlert(payload);
    });
    return () => {
      socket.off('item:created');
      socket.off('item:updated');
      socket.off('item:deleted');
      socket.off('match:found');
    };
  }, []);

  function handlePostSuccess(result) {
    setView('feed');
    loadItems();
    if (result?.item?.id) {
      setSelectedItemId(result.item.id);
    }
  }

  const totalCount = items.length;
  const lostCount = items.filter((i) => i.type === 'lost').length;
  const foundCount = items.filter((i) => i.type === 'found').length;
  const resolvedCount = items.filter((i) => i.status === 'resolved' || i.status === 'done').length;
  const recoveryPct = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

  return (
    <div className="relative mx-auto flex min-h-screen max-w-[1440px] flex-col gap-5 p-3 sm:p-5 lg:flex-row">
      {/* Subtle Animated Floating Background Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="bg-orb absolute -left-20 top-10 h-80 w-80 rounded-full bg-[#EA6248]/25 blur-3xl" />
        <div className="bg-orb-delayed absolute right-10 top-1/3 h-96 w-96 rounded-full bg-[#F2EAE1]/30 blur-3xl" />
      </div>

      <Navbar
        view={view}
        setView={setView}
        user={user}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenFeedback={() => setShowFeedbackModal(true)}
        alertsCount={alertsCount}
        onOpenLost={() => openProtectedView('post-lost')}
        onOpenFound={() => openProtectedView('post-found')}
        search={search}
        setSearch={setSearch}
        onSearchSubmit={loadItems}
      />

      <main className="min-w-0 flex-1 space-y-5">
        {/* Inline Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-1 pt-1">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white drop-shadow-xs sm:text-3xl">
              Campus Lost &amp; <span className="font-serif-italic font-normal text-3xl sm:text-4xl">Found</span>
            </h1>
            <p className="mt-0.5 text-xs text-white/80 sm:text-sm">
              University Lost &amp; Found Portal · Smart Visual Matching
            </p>
          </div>

          <div className="hidden items-center gap-2.5 sm:flex">
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => openProtectedView('post-lost')}
              className="rounded-full border border-white/25 bg-black/25 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-black/40"
            >
              Report Lost Item
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => openProtectedView('post-found')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1E1917] shadow-md transition hover:bg-[#F7EFE8]"
            >
              <Plus className="h-3.5 w-3.5" /> Report Found
            </motion.button>
          </div>
        </div>

        {/* Real-time Socket.io Match Notification Banner */}
        <AnimatePresence>
          {realtimeAlert && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="coral-gradient flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-white"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
                  <BellRing className="h-4 w-4 animate-bounce" />
                </div>
                <div className="text-sm">
                  <span className="font-bold">Real-Time Match Found!</span>{' '}
                  <span className="text-white/90">
                    &ldquo;{realtimeAlert.newItem.title}&rdquo; matches &ldquo;{realtimeAlert.topMatch.title}&rdquo; ({realtimeAlert.topMatch.similarity}%)
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSelectedItemId(realtimeAlert.newItem.id);
                    setRealtimeAlert(null);
                  }}
                  className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1E1917]"
                >
                  View Match
                </button>
                <button
                  onClick={() => setRealtimeAlert(null)}
                  className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            {view === 'post-lost' && (
              <ItemForm
                type="lost"
                user={user}
                onOpenAuth={() => setShowAuthModal(true)}
                onCancel={() => setView('feed')}
                onSuccess={handlePostSuccess}
              />
            )}

            {view === 'post-found' && (
              <ItemForm
                type="found"
                user={user}
                onOpenAuth={() => setShowAuthModal(true)}
                onCancel={() => setView('feed')}
                onSuccess={handlePostSuccess}
              />
            )}

            {view === 'profile' && user && (
              <ProfileView
                user={user}
                campusStats={{ total: totalCount, lost: lostCount, found: foundCount }}
                onLogout={handleLogout}
                onOpenLost={() => openProtectedView('post-lost')}
                onOpenFound={() => openProtectedView('post-found')}
                onOpenMap={() => setView('map')}
                onSelectItem={(id) => setSelectedItemId(id)}
                onRefreshFeed={loadItems}
              />
            )}

            {view === 'admin' && <AdminPanel onRefresh={loadItems} />}

            {view === 'map' && (
              <CampusHeatmap items={items} onSelectItem={(id) => setSelectedItemId(id)} />
            )}

            {view === 'feed' && (
              <div className="space-y-5">
                {/* Row 1: Asymmetric Hero Bento Split (8 + 4 cols) */}
                <div className="grid gap-5 lg:grid-cols-12">
                  {/* Left Coral Hero Card */}
                  <div className="coral-gradient glass-shine relative overflow-hidden rounded-3xl p-6 text-white lg:col-span-8">
                    <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                      <div className="space-y-4">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-md">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
                          Smart Visual Matching · Live
                        </span>

                        <div>
                          <h2 className="text-2xl font-bold leading-snug sm:text-3xl">
                            Find lost campus items on a{' '}
                            <span className="font-serif-italic font-normal text-3xl sm:text-4xl">roll</span>
                          </h2>
                          <p className="mt-1.5 max-w-md text-xs text-white/80 sm:text-sm">
                            Upload a photo or describe your lost item. Our smart matching system compares photos &amp; descriptions to suggest instant matches.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <motion.button
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => openProtectedView('post-lost')}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1E1917] shadow-sm transition hover:bg-[#F7EFE8]"
                          >
                            Report Lost <ArrowUpRight className="h-3.5 w-3.5" />
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => openProtectedView('post-found')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
                          >
                            + Report Found
                          </motion.button>
                        </div>
                      </div>

                      {/* Animated Circular Progress Ring */}
                      <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
                        <div className="relative flex h-24 w-24 items-center justify-center">
                          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                            <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.22)" strokeWidth="9" fill="none" />
                            <motion.circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#FFFFFF"
                              strokeWidth="9"
                              strokeLinecap="round"
                              fill="none"
                              initial={{ strokeDasharray: '0 251' }}
                              animate={{ strokeDasharray: `${Math.max(12, recoveryPct) * 2.51} 251` }}
                              transition={{ duration: 0.9, ease: 'easeOut' }}
                            />
                          </svg>
                          <div className="absolute text-center">
                            <span className="text-xl font-extrabold tabular-nums">{recoveryPct}%</span>
                            <p className="text-[10px] text-white/80">returned</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Frosted Glass Quick Controls Card */}
                  <div className="glass-card flex flex-col justify-between rounded-3xl p-5 lg:col-span-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E1917]">Quick Filters</h3>
                        <span className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-[#1E1917]">
                          Campus Feed
                        </span>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          loadItems();
                        }}
                        className="mt-3 flex gap-2"
                      >
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#6B5D57]" />
                          <input
                            type="text"
                            placeholder="Search wallet, charger, library..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-white/50 bg-white/60 py-2 pl-8 pr-3 text-xs text-[#1E1917] placeholder-[#6B5D57] focus:border-[#C6402C] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="rounded-xl bg-[#1E1917] px-3 py-2 text-xs font-semibold text-white transition hover:bg-black"
                        >
                          Go
                        </button>
                      </form>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {['all', 'lost', 'found'].map((t) => (
                          <button
                            key={t}
                            onClick={() => setTypeFilter(t)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                              typeFilter === t
                                ? 'bg-[#DF5139] text-white shadow-xs'
                                : 'bg-white/60 text-[#1E1917] hover:bg-white'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>

                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full rounded-xl border border-white/50 bg-white/60 px-3 py-2 text-xs font-medium text-[#1E1917] focus:outline-none"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>Category: {c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Row 2: 4-Column 3D Tilt KPI Grid */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <TiltCard delay={0.05} className="glass-card rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/70 text-[#1E1917]">
                        <Layers className="h-4 w-4" />
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        Live
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold tabular-nums text-[#1E1917]">{totalCount}</p>
                    <p className="text-xs text-[#6B5D57]">Total Campus Reports</p>
                  </TiltCard>

                  <TiltCard delay={0.1} className="glass-card rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-700">
                        <AlertCircle className="h-4 w-4" />
                      </span>
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                        Active
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold tabular-nums text-[#1E1917]">{lostCount}</p>
                    <p className="text-xs text-[#6B5D57]">Lost Item Requests</p>
                  </TiltCard>

                  <TiltCard delay={0.15} className="coral-gradient rounded-2xl p-4 text-white">
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white">
                        Smart Match
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold tabular-nums">{foundCount}</p>
                    <p className="text-xs text-white/85">Found Items Ready to Match</p>
                  </TiltCard>

                  <TiltCard delay={0.2} className="glass-card rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        Verified
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold tabular-nums text-[#1E1917]">{resolvedCount}</p>
                    <p className="text-xs text-[#6B5D57]">Items Returned</p>
                  </TiltCard>
                </div>

                {/* Row 3: Glassy 3D Tilt Items Feed or Shimmer Skeletons */}
                {loading ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} className="glass-card overflow-hidden rounded-3xl p-4">
                        <div className="skeleton-shimmer h-36 w-full rounded-2xl" />
                        <div className="skeleton-shimmer mt-3 h-4 w-2/3 rounded-full" />
                        <div className="skeleton-shimmer mt-2 h-3 w-1/2 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : items.length === 0 ? (
                  <div className="glass-card rounded-3xl p-12 text-center">
                    <Sparkles className="mx-auto h-9 w-9 text-[#DF5139]" />
                    <h3 className="mt-3 text-lg font-bold text-[#1E1917]">No items reported yet</h3>
                    <p className="mt-1 text-sm text-[#6B5D57]">
                      Be the first to report a Lost or Found item on campus.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        onClick={() => setView('post-lost')}
                        className="rounded-full bg-[#1E1917] px-5 py-2.5 text-xs font-bold text-white"
                      >
                        Report Lost Item
                      </button>
                      <button
                        onClick={() => setView('post-found')}
                        className="coral-gradient rounded-full px-5 py-2.5 text-xs font-bold text-white"
                      >
                        Report Found Item
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item, idx) => (
                      <TiltCard
                        key={item.id}
                        delay={Math.min(0.4, idx * 0.05)}
                        onClick={() => setSelectedItemId(item.id)}
                        className="glass-card group cursor-pointer overflow-hidden rounded-3xl"
                      >
                        <div className="relative h-44 bg-black/10">
                          {item.image_data ? (
                            <img
                              src={item.image_data}
                              alt={item.title}
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-108"
                            />
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center text-[#6B5D57]">
                              <ImageOff className="h-8 w-8 opacity-60" />
                              <span className="mt-1 text-xs font-medium">Text Report</span>
                            </div>
                          )}
                          <span
                            className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm ${
                              item.type === 'lost'
                                ? 'bg-[#1E1917]/85 text-white backdrop-blur-md'
                                : 'coral-gradient text-white'
                            }`}
                          >
                            {item.type}
                          </span>
                          {(item.status === 'resolved' || item.status === 'done') && (
                            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                              <ShieldCheck className="h-3 w-3" /> Done
                            </span>
                          )}
                        </div>

                        <div className="p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#C6402C]">
                              {item.category}
                            </span>
                            <span className="flex items-center gap-1 text-[11px] font-medium text-[#6B5D57]">
                              <Calendar className="h-3 w-3" /> {item.date_reported}
                            </span>
                          </div>
                          <h3 className="mt-2 truncate text-base font-bold text-[#1E1917]">{item.title}</h3>
                          <p className="mt-1 line-clamp-2 text-xs text-[#6B5D57]">
                            {item.description || 'Click to view details & matches'}
                          </p>
                          <div className="mt-3 flex items-center justify-between border-t border-white/40 pt-2.5 text-xs font-medium text-[#1E1917]">
                            <span className="flex items-center gap-1.5 truncate">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#DF5139]" />
                              <span className="truncate">{item.location}</span>
                            </span>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6B5D57] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DF5139]" />
                          </div>
                        </div>
                      </TiltCard>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <ItemDetailModal
        itemId={selectedItemId}
        onClose={() => setSelectedItemId(null)}
        onSelectMatch={(matchId) => setSelectedItemId(matchId)}
        onRefresh={loadItems}
      />

      <AnimatePresence>
        {showAuthModal && (
          <AuthModal
            onClose={() => setShowAuthModal(false)}
            onAuthSuccess={(u) => setUser(u)}
          />
        )}
        {showFeedbackModal && (
          <FeedbackModal
            user={user}
            onClose={() => setShowFeedbackModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
