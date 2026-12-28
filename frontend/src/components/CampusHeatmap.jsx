import { useMemo, useState } from 'react';
import { Flame, MapPin, AlertCircle, CheckCircle2, ArrowUpRight } from 'lucide-react';

export default function CampusHeatmap({ items, onSelectItem }) {
  const [mode, setMode] = useState('all'); // 'all' | 'lost' | 'found'
  const [selectedLocation, setSelectedLocation] = useState(null);

  const zones = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const rawLoc = (item.location || 'Unknown Campus Area').trim();
      const key = rawLoc.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: rawLoc,
          lost: 0,
          found: 0,
          resolved: 0,
          items: [],
        });
      }
      const entry = map.get(key);
      if (item.type === 'lost') entry.lost += 1;
      if (item.type === 'found') entry.found += 1;
      if (item.status === 'resolved') entry.resolved += 1;
      entry.items.push(item);
    });

    return Array.from(map.values())
      .filter((z) => {
        if (mode === 'lost') return z.lost > 0;
        if (mode === 'found') return z.found > 0;
        return true;
      })
      .sort((a, b) => {
        if (mode === 'lost') return b.lost - a.lost;
        if (mode === 'found') return b.found - a.found;
        return b.items.length - a.items.length;
      });
  }, [items, mode]);

  const activeZone = zones.find((z) => z.key === selectedLocation) || zones[0] || null;

  function getZoneStyle(zone) {
    const diff = zone.lost - zone.found;
    if (mode === 'lost' || (mode === 'all' && diff > 0)) {
      const intensity = Math.min(3, zone.lost);
      if (intensity >= 3) return 'border-rose-400/70 bg-rose-500/25 shadow-rose-500/15';
      if (intensity === 2) return 'border-rose-300/60 bg-rose-500/15';
      return 'border-rose-200/60 bg-rose-500/10';
    }
    if (mode === 'found' || (mode === 'all' && diff < 0)) {
      const intensity = Math.min(3, zone.found);
      if (intensity >= 3) return 'border-emerald-400/70 bg-emerald-500/25 shadow-emerald-500/15';
      if (intensity === 2) return 'border-emerald-300/60 bg-emerald-500/15';
      return 'border-emerald-200/60 bg-emerald-500/10';
    }
    return 'border-white/50 bg-white/45';
  }

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div className="flex items-center gap-3">
          <div className="coral-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-white">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1E1917]">Campus Lost &amp; Found Heatmap</h2>
            <p className="text-xs text-[#6B5D57]">
              Red dots = more items lost · Green dots = more items found · Campus block hotspot analytics
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Blocks' },
            { id: 'lost', label: 'Lost Hotspots (Red)' },
            { id: 'found', label: 'Found Hotspots (Green)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === tab.id
                  ? 'bg-[#1E1917] text-white'
                  : 'bg-white/70 text-[#1E1917] hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-xs font-semibold text-[#1E1917]">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-rose-600 shadow-xs shadow-rose-500/50" />
            Lost Item Report (Red Dot)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-emerald-600 shadow-xs shadow-emerald-500/50" />
            Found Item Report (Green Dot)
          </span>
        </div>
        <span className="text-[#6B5D57]">{zones.length} active campus location(s)</span>
      </div>

      {zones.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center text-sm text-[#6B5D57]">
          No location data available yet. Post a Lost or Found item to see campus hotspots.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Heatmap Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {zones.map((zone) => {
              const isSelected = activeZone?.key === zone.key;
              return (
                <button
                  key={zone.key}
                  onClick={() => setSelectedLocation(zone.key)}
                  className={`glass-card flex flex-col justify-between rounded-3xl border p-5 text-left transition hover:-translate-y-0.5 ${getZoneStyle(
                    zone
                  )} ${isSelected ? 'ring-2 ring-[#1E1917]' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-[#1E1917]" />
                      <h3 className="text-sm font-bold text-[#1E1917]">{zone.name}</h3>
                    </div>
                    <span className="rounded-full bg-white/75 px-2.5 py-0.5 text-[11px] font-bold text-[#1E1917]">
                      {zone.items.length} total
                    </span>
                  </div>

                  {/* Visual Red & Green Dots */}
                  <div className="my-4 flex flex-wrap gap-1.5">
                    {Array.from({ length: zone.lost }).map((_, i) => (
                      <span
                        key={`l-${i}`}
                        title="Lost Item"
                        className="h-3.5 w-3.5 rounded-full border border-white/80 bg-rose-600 shadow-xs"
                      />
                    ))}
                    {Array.from({ length: zone.found }).map((_, i) => (
                      <span
                        key={`f-${i}`}
                        title="Found Item"
                        className="h-3.5 w-3.5 rounded-full border border-white/80 bg-emerald-600 shadow-xs"
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 text-rose-800">
                      <AlertCircle className="h-3.5 w-3.5" /> {zone.lost} Lost
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {zone.found} Found
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Block Drill-Down */}
          <div className="glass-card-strong rounded-3xl p-5 lg:col-span-5">
            {activeZone && (
              <>
                <div className="border-b border-white/50 pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5D57]">
                    Selected Campus Zone
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-[#1E1917]">{activeZone.name}</h3>
                  <p className="text-xs text-[#6B5D57]">
                    {activeZone.lost} lost · {activeZone.found} found · {activeZone.resolved} returned
                  </p>
                </div>

                <div className="mt-4 space-y-2.5">
                  {activeZone.items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onSelectItem(item.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 p-3 text-left transition hover:bg-white"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full ${
                            item.type === 'lost' ? 'bg-rose-600' : 'bg-emerald-600'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#1E1917]">{item.title}</p>
                          <p className="truncate text-[11px] text-[#6B5D57]">
                            {item.type.toUpperCase()} · {item.date_reported}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6B5D57]" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
