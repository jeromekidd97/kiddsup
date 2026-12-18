import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  MapPin,
  Plus,
  RefreshCw,
  ExternalLink,
  Trash2,
  X,
  Clock,
  Ticket,
  Globe,
  AlertCircle,
  Users,
  Sparkles,
} from 'lucide-react';
import type { UgandaEvent, UgandaEventCategory, UserProfile } from '../types';
import { UGANDA_CITIES } from '../lib/countries';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../lib/firebase';
import { soundEngine } from '../lib/soundEngine';

const EVENT_CATEGORIES: Array<'All' | UgandaEventCategory> = [
  'All',
  'Music & Culture',
  'Tech & Startups',
  'Sports',
  'Community',
  'Food & Nightlife',
  'Arts & Comedy',
];

const CITY_FILTERS = ['All Uganda', ...UGANDA_CITIES];

interface LiveSource {
  url: string;
  title?: string;
}

interface LiveUpdateResult {
  summary: string;
  sources: LiveSource[];
  queriedAt: string;
  city: string;
  category: string;
}

interface EventsViewProps {
  profile: UserProfile;
  events: UgandaEvent[];
  onCreateEvent: (payload: {
    title: string;
    description: string;
    city: string;
    venue: string;
    category: string;
    eventDate: string;
    eventTime?: string;
    ticketInfo?: string;
    linkUrl?: string;
  }) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
}

function renderGroundedLines(markdown: string) {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((raw, idx) => {
    const isBullet = /^[-*•]\s+/.test(raw);
    const isHeading = /^#{1,4}\s+/.test(raw);
    const clean = raw
      .replace(/^#{1,4}\s+/, '')
      .replace(/^[-*•]\s+/, '');

    // Split **bold** segments safely as React nodes (no dangerouslySetInnerHTML)
    const parts = clean.split(/(\*\*[^*]+\*\*)/g).map((seg, i) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-slate-900 dark:text-white">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{seg}</React.Fragment>;
    });

    if (isHeading) {
      return (
        <h4
          key={idx}
          className="font-display text-sm font-bold text-emerald-700 dark:text-emerald-300 pt-2 first:pt-0"
        >
          {parts}
        </h4>
      );
    }

    if (isBullet) {
      return (
        <div
          key={idx}
          className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
        >
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <p className="min-w-0 flex-1">{parts}</p>
        </div>
      );
    }

    return (
      <p key={idx} className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
        {parts}
      </p>
    );
  });
}

export function EventsView({
  profile,
  events,
  onCreateEvent,
  onDeleteEvent,
}: EventsViewProps) {
  const [cityFilter, setCityFilter] = useState<string>('All Uganda');
  const [categoryFilter, setCategoryFilter] = useState<'All' | UgandaEventCategory>('All');
  const [activeSection, setActiveSection] = useState<'live' | 'community'>('community');

  // Live grounded Uganda updates state
  const [liveData, setLiveData] = useState<LiveUpdateResult | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Community event composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('Kampala');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<UgandaEventCategory>('Music & Culture');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [ticketInfo, setTicketInfo] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const cityMatch =
        cityFilter === 'All Uganda' ||
        ev.city.toLowerCase() === cityFilter.toLowerCase();
      const catMatch =
        categoryFilter === 'All' || ev.category === categoryFilter;
      return cityMatch && catMatch;
    });
  }, [events, cityFilter, categoryFilter]);

  const handleFetchLiveUpdates = async () => {
    soundEngine.playRefreshWhoosh();
    setLoadingLive(true);
    setLiveError(null);
    try {
      const res = await fetch('/api/uganda-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: cityFilter,
          category: categoryFilter,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load live Uganda events right now.');
      }
      setLiveData(data as LiveUpdateResult);
      soundEngine.playSuccess();
    } catch (err) {
      soundEngine.playErrorThud();
      setLiveError(
        err instanceof Error ? err.message : 'Unable to reach the live events service.',
      );
    } finally {
      setLoadingLive(false);
    }
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !venue.trim() || !eventDate.trim()) {
      setFormError('Title, venue, and date are required.');
      return;
    }
    setPosting(true);
    try {
      await onCreateEvent({
        title: title.trim().slice(0, 120),
        description: description.trim().slice(0, 800),
        city: city.trim() || 'Kampala',
        venue: venue.trim().slice(0, 120),
        category,
        eventDate: eventDate.trim().slice(0, 30),
        eventTime: eventTime.trim().slice(0, 30) || undefined,
        ticketInfo: ticketInfo.trim().slice(0, 80) || undefined,
        linkUrl: linkUrl.trim().slice(0, 400) || undefined,
      });
      soundEngine.playStorySnap();
      setComposerOpen(false);
      setTitle('');
      setDescription('');
      setVenue('');
      setEventDate('');
      setEventTime('');
      setTicketInfo('');
      setLinkUrl('');
      setActiveSection('community');
    } catch (err) {
      soundEngine.playErrorThud();
      setFormError(err instanceof Error ? err.message : 'Could not publish event.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <span>Uganda Events</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real community listings &amp; live verified updates across UG
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          type="button"
          onClick={() => {
            soundEngine.playModalOpen();
            setComposerOpen(true);
          }}
          className="min-h-[40px] px-4 rounded-full kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-600/25 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Post Event
        </motion.button>
      </div>

      {/* Section Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl liquid-glass">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            setActiveSection('community');
          }}
          className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSection === 'community'
              ? 'kidds-brand-gradient text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Community ({events.length})
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            setActiveSection('live');
          }}
          className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSection === 'live'
              ? 'kidds-brand-gradient text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          Live Web Updates
        </button>
      </div>

      {/* City & Category Filters */}
      <div className="liquid-glass rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {CITY_FILTERS.map((c) => {
            const active = cityFilter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setCityFilter(c);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {EVENT_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setCategoryFilter(cat);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400/70 bg-amber-400/20 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {activeSection === 'community' ? (
        <div className="space-y-3">
          {filteredEvents.length === 0 ? (
            <div className="liquid-glass rounded-3xl p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl kidds-brand-gradient text-white flex items-center justify-center shadow-lg shadow-emerald-600/20">
                <Calendar className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  No community events posted yet
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                  Only real events shared by Kiddsup members appear here. Post an event happening in your town or switch to Live Web Updates to search verified happenings in Uganda.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playModalOpen();
                    setComposerOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-emerald-600/20 cursor-pointer"
                >
                  Post Real Event
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection('live');
                    void handleFetchLiveUpdates();
                  }}
                  className="px-5 py-2.5 rounded-2xl liquid-glass text-slate-800 dark:text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-emerald-500" />
                  Check Live Updates
                </button>
              </div>
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <motion.article
                key={ev.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="liquid-glass rounded-3xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={ev.authorAvatar} name={ev.authorName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {ev.authorName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        @{ev.authorUsername} · {formatRelativeTime(ev.createdAt?.toDate?.())}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                      {ev.category}
                    </span>
                    {ev.authorId === profile.uid && (
                      <button
                        type="button"
                        aria-label="Delete event"
                        onClick={() => {
                          soundEngine.playDeleteTick();
                          void onDeleteEvent(ev.id);
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {ev.title}
                  </h3>
                  {ev.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ev.description}
                    </p>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-700 dark:text-slate-200">
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate font-medium">
                      {ev.eventDate}
                      {ev.eventTime ? ` · ${ev.eventTime}` : ''}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5">
                    <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate font-medium">
                      {ev.venue}, {ev.city}
                    </span>
                  </div>
                </div>

                {(ev.ticketInfo || ev.linkUrl) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {ev.ticketInfo ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <Ticket className="w-3.5 h-3.5" />
                        {ev.ticketInfo}
                      </span>
                    ) : (
                      <span />
                    )}
                    {ev.linkUrl && /^https?:\/\//i.test(ev.linkUrl) && (
                      <a
                        href={ev.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:underline"
                      >
                        Event details
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </motion.article>
            ))
          )}
        </div>
      ) : (
        <section className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-500" />
                Live Uganda Search Updates
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded in real-time web results for {cityFilter} · {categoryFilter}
              </p>
            </div>
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              disabled={loadingLive}
              onClick={() => void handleFetchLiveUpdates()}
              className="px-4 py-2 rounded-2xl kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md shadow-emerald-600/20 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
              {loadingLive ? 'Searching...' : liveData ? 'Refresh Live' : 'Fetch Live Events'}
            </motion.button>
          </div>

          {liveError && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-4 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{liveError}</span>
            </div>
          )}

          {!liveData && !loadingLive && !liveError && (
            <div className="rounded-2xl bg-white/50 dark:bg-white/5 p-6 text-center space-y-2">
              <Globe className="w-8 h-8 mx-auto text-emerald-500/80" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Ready to search real upcoming events across Uganda
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Tap Fetch Live Events to pull verified current concerts, festivals, tech meetups, and fixtures with clickable source links.
              </p>
            </div>
          )}

          {loadingLive && (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-500" />
              <span>Checking verified web sources for {cityFilter}...</span>
            </div>
          )}

          {liveData && !loadingLive && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/65 dark:bg-slate-900/60 border border-slate-200/70 dark:border-white/10 p-4 space-y-2.5">
                {renderGroundedLines(liveData.summary)}
              </div>

              {liveData.sources.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    Verified Sources
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {liveData.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2.5 rounded-2xl bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
                      >
                        <span className="truncate font-medium">{src.title || src.url}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Clock className="w-3 h-3" />
                Updated {new Date(liveData.queriedAt).toLocaleString()}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Post Real Event Modal */}
      <AnimatePresence>
        {composerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setComposerOpen(false)}
          >
            <motion.form
              onSubmit={handleSubmitEvent}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="liquid-glass-strong rounded-[32px] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Post a Uganda Event
                </h3>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Event Name
                </span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Kampala Acoustic Night"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    City
                  </span>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    {UGANDA_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as UgandaEventCategory)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    {EVENT_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Venue
                </span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Exact venue or landmark"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Date
                  </span>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Time (Optional)
                  </span>
                  <input
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Details (Optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={800}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share schedule, lineup, or what to bring..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Entry / Tickets (Optional)
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={ticketInfo}
                    onChange={(e) => setTicketInfo(e.target.value)}
                    placeholder="e.g. Free or UGX 20,000"
                    className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ticket / Info Link (Optional)
                  </span>
                  <input
                    type="url"
                    maxLength={400}
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </label>
              </div>

              {formError && (
                <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs px-4 py-2.5">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={posting || !title.trim() || !venue.trim() || !eventDate.trim()}
                className="w-full min-h-[48px] rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-emerald-600/25 disabled:opacity-50 cursor-pointer"
              >
                {posting ? 'Publishing Event...' : 'Publish Uganda Event'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
