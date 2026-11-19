'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Headphones, Filter, Search, BookOpen, Sparkles, Volume2, Radio, Play } from 'lucide-react';
import type { AudioBadge } from '@waims/types';
import { AudioBadgeIndicator } from '../../../components/audio/audio-badge';
import { MiniAudioPlayer, type AudioTrackInfo } from '../../../components/audio/mini-audio-player';

export default function AudioListingPage() {
  const [badges, setBadges] = useState<AudioBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [selectedFormat, setSelectedFormat] = useState<string>('all');
  const [selectedDuration, setSelectedDuration] = useState<string>('all');
  const [activeTrack, setActiveTrack] = useState<AudioTrackInfo | null>(null);

  useEffect(() => {
    async function loadAudioDirectory() {
      try {
        setLoading(true);
        const res = await fetch('/api/audio/badges');
        if (res.ok) {
          const data = await res.json();
          setBadges(data.badges || []);
        }
      } catch {
        // graceful offline fallback
      } finally {
        setLoading(false);
      }
    }
    loadAudioDirectory();
  }, []);

  const filteredBadges = useMemo(() => {
    return badges.filter((item) => {
      // Query search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title?.toLowerCase().includes(q);
        const matchesAuthor = item.authorName?.toLowerCase().includes(q);
        const matchesStream = item.stream?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesAuthor && !matchesStream) return false;
      }

      // Language filter
      if (selectedLanguage !== 'all') {
        if (item.language && item.language !== selectedLanguage) return false;
      }

      // Format filter
      if (selectedFormat !== 'all') {
        if (item.format !== selectedFormat) return false;
      }

      // Duration filter
      if (selectedDuration !== 'all') {
        const dur = item.durationMinutes || 0;
        if (selectedDuration === 'short' && dur > 30) return false;
        if (selectedDuration === 'medium' && (dur < 30 || dur > 90)) return false;
        if (selectedDuration === 'long' && dur < 90) return false;
      }

      return true;
    });
  }, [badges, searchQuery, selectedLanguage, selectedFormat, selectedDuration]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <header className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white">
                <Headphones size={18} />
              </span>
              <h1 className="text-[28px] font-bold tracking-tight text-ink">Audio Library</h1>
            </div>
            <p className="mt-1.5 max-w-2xl text-[14.5px] text-ink-2">
              Listen to published works on WAIMS: human studio narrations, neural AI audio, word-synced read-along editions, and executive summaries.
            </p>
          </div>

          <Link href="/books" className="p-btn plain slim inline-flex items-center gap-1.5 text-[13px]">
            <BookOpen size={15} />
            Browse Full Catalog
          </Link>
        </div>
      </header>

      {/* Main Layout: Filters Sidebar + Results */}
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Filters Panel */}
        <aside aria-label="Audio filters">
          <div className="p-card solid sticky top-20 flex flex-col gap-5">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Filter size={15} />
              <span>Filters</span>
            </div>

            {/* Search Input */}
            <div>
              <label htmlFor="audio-search" className="block text-[12px] font-medium text-ink-2">
                Search Audio
              </label>
              <div className="relative mt-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                <input
                  id="audio-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Title, author, topic..."
                  className="w-full rounded-[8px] border border-[var(--p-border)] bg-[var(--p-surface)] py-1.5 pl-8 pr-3 text-[12.5px] text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Format Filter */}
            <div>
              <label className="block text-[12px] font-medium text-ink-2 mb-1.5">Format</label>
              <div className="flex flex-col gap-1 text-[12.5px]">
                {[
                  { value: 'all', label: 'All Formats', icon: Radio },
                  { value: 'human', label: 'Studio Audiobook', icon: Headphones },
                  { value: 'ai', label: 'Neural AI Narration', icon: Sparkles },
                  { value: 'read_along', label: 'Read-Along Sync', icon: Volume2 },
                  { value: 'summary', label: 'Audio Summary', icon: Radio },
                ].map((fmt) => (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => setSelectedFormat(fmt.value)}
                    className={`flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left transition-colors ${
                      selectedFormat === fmt.value
                        ? 'bg-accent-soft font-semibold text-accent'
                        : 'text-ink-2 hover:bg-[var(--p-hover)] hover:text-ink'
                    }`}
                  >
                    <fmt.icon size={13} />
                    <span>{fmt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Language Filter */}
            <div>
              <label htmlFor="audio-lang" className="block text-[12px] font-medium text-ink-2 mb-1.5">
                Language
              </label>
              <select
                id="audio-lang"
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2 text-[12.5px] text-ink focus:border-accent focus:outline-none"
              >
                <option value="all">All Languages</option>
                <option value="en">English</option>
                <option value="hi">Hindi (हिंदी)</option>
                <option value="bilingual">Bilingual</option>
              </select>
            </div>

            {/* Duration Filter */}
            <div>
              <label htmlFor="audio-duration" className="block text-[12px] font-medium text-ink-2 mb-1.5">
                Duration
              </label>
              <select
                id="audio-duration"
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2 text-[12.5px] text-ink focus:border-accent focus:outline-none"
              >
                <option value="all">Any Duration</option>
                <option value="short">Under 30 minutes</option>
                <option value="medium">30 to 90 minutes</option>
                <option value="long">90+ minutes</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedLanguage('all');
                setSelectedFormat('all');
                setSelectedDuration('all');
              }}
              className="p-btn plain slim text-[12px] text-ink-3 hover:text-ink"
            >
              Reset Filters
            </button>
          </div>
        </aside>

        {/* Audio Publications Grid */}
        <section aria-live="polite">
          {loading ? (
            <div className="py-20 text-center text-ink-2">Loading audio library...</div>
          ) : filteredBadges.length === 0 ? (
            <div className="p-card solid flex flex-col items-center gap-2 py-16 text-center">
              <Headphones size={32} strokeWidth={1.5} className="text-ink-2" />
              <h2 className="text-[15px] font-semibold text-ink">No audio content found</h2>
              <p className="max-w-xs text-[13px] text-ink-2">
                Try adjusting your filters or search query to find available recordings.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between text-[13px] text-ink-2">
                <span>{filteredBadges.length} audio recordings available</span>
                <span className="text-[12px]">Click &ldquo;Preview&rdquo; to listen instantly</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {filteredBadges.map((badge) => (
                  <article
                    key={badge.bookId}
                    className="p-card p-lift flex flex-col justify-between gap-4 !p-4 transition-all"
                  >
                    <div>
                      {/* Top badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                        <AudioBadgeIndicator badge={badge} />
                        {badge.stream && (
                          <span className="p-badge text-[10.5px]">{badge.stream}</span>
                        )}
                      </div>

                      {/* Title & Author */}
                      <h3 className="text-[15px] font-bold leading-snug text-ink">
                        {badge.title || 'Untitled Work'}
                      </h3>
                      <p className="mt-1 text-[13px] text-ink-2">
                        by {badge.authorName || 'WAIMS Contributor'}
                      </p>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between gap-3 border-t border-[var(--p-border)] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTrack({
                            id: badge.bookId,
                            title: badge.title || 'Audiobook',
                            authorName: badge.authorName,
                            format: badge.format,
                            sampleUrl: badge.sampleUrl,
                            durationMinutes: badge.durationMinutes,
                          })
                        }
                        className="p-btn primary slim inline-flex items-center gap-1.5 text-[12.5px]"
                      >
                        <Play size={13} className="fill-current" />
                        Preview Sample
                      </button>

                      <Link
                        href={`/books/${encodeURIComponent(badge.bookId)}`}
                        className="text-[12.5px] text-ink-2 hover:text-accent hover:underline"
                      >
                        Book Details →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Floating Mini Audio Player */}
      <MiniAudioPlayer track={activeTrack} onClose={() => setActiveTrack(null)} />
    </div>
  );
}
