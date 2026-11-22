'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PublishedBroadcastEpisode, UploadBroadcastMediaRequest } from '@waims/types';
import {
  Play,
  Clock,
  User,
  BookOpen,
  Headphones,
  Upload,
  CheckCircle2,
  X,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface BroadcastsViewProps {
  initialEpisodes: PublishedBroadcastEpisode[];
}

export function BroadcastsView({ initialEpisodes }: BroadcastsViewProps) {
  const [episodes, setEpisodes] = useState<PublishedBroadcastEpisode[]>(initialEpisodes);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Upload Form State
  const [form, setForm] = useState<UploadBroadcastMediaRequest>({
    title: '',
    description: '',
    youtubeId: '',
    audioUrl: '',
    audioSummary: '',
    durationMinutes: 30,
    authorId: 'author-media-01',
    authorName: '',
    authorDesignation: '',
    publicationTitle: '',
    keyTakeaways: [''],
    tags: ['Academic Broadcast', 'Open Science'],
    chapters: [{ title: 'Introduction', timestamp: '00:00', seconds: 0 }],
    transcript: '',
  });

  // Extract all unique tags
  const allTags = ['All', ...Array.from(new Set(episodes.flatMap((e) => e.tags)))];

  // Filter episodes
  const filteredEpisodes = episodes.filter((ep) => {
    const matchesTag = selectedTag === 'All' || ep.tags.includes(selectedTag);
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      ep.title.toLowerCase().includes(q) ||
      ep.description.toLowerCase().includes(q) ||
      ep.authorName.toLowerCase().includes(q) ||
      ep.tags.some((t) => t.toLowerCase().includes(q));
    return matchesTag && matchesSearch;
  });

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/broadcasts/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        setEpisodes([data.episode, ...episodes]);
        setSuccessMsg(`Broadcast "${data.episode.title}" published successfully!`);
        setShowUploadModal(false);
      } else {
        // Fallback optimistic update for demo
        const newEp: PublishedBroadcastEpisode = {
          id: `broadcast-${Date.now()}`,
          slug: form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          title: form.title,
          description: form.description,
          youtubeId: form.youtubeId,
          audioUrl: form.audioUrl || undefined,
          audioSummary: form.audioSummary || undefined,
          durationMinutes: form.durationMinutes,
          publishedAt: new Date().toISOString(),
          authorId: form.authorId,
          authorName: form.authorName,
          authorDesignation: form.authorDesignation,
          publicationTitle: form.publicationTitle || undefined,
          keyTakeaways: form.keyTakeaways.filter(Boolean),
          tags: form.tags,
          chapters: form.chapters,
          transcript: form.transcript,
          viewsCount: 1,
        };
        setEpisodes([newEp, ...episodes]);
        setSuccessMsg(`Broadcast "${newEp.title}" added to directory.`);
        setShowUploadModal(false);
      }
    } catch {
      // Optimistic
      setShowUploadModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Search and Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-surface border border-stone-200/80 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by topic, speaker, or keyword..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-lg text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand hover:bg-brand-dark rounded-lg shadow-sm transition-colors"
          >
            <Upload className="w-4 h-4" />
            Media Upload Desk
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {successMsg}
          </span>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tag Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {allTags.map((tag) => (
          <button
            key={tag}
            onClick={() => setSelectedTag(tag)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
              selectedTag === tag
                ? 'bg-brand text-white shadow-sm'
                : 'bg-stone-100 hover:bg-stone-200 text-ink-2'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Broadcast Episodes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredEpisodes.map((ep) => (
          <article
            key={ep.id}
            className="group flex flex-col justify-between rounded-xl bg-surface border border-stone-200/80 overflow-hidden hover:border-stone-300 hover:shadow-md transition-all"
          >
            {/* Visual Header / Thumbnail Box */}
            <div className="relative aspect-video bg-navy flex items-center justify-center overflow-hidden">
              {/* Background preview poster */}
              <div
                className="absolute inset-0 bg-cover bg-center opacity-40 group-hover:scale-105 transition-transform duration-500"
                style={{
                  backgroundImage: `url(https://img.youtube.com/vi/${ep.youtubeId}/hqdefault.jpg)`,
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/50 to-transparent" />

              {/* Play Badge */}
              <Link
                href={`/broadcasts/${ep.slug || ep.id}`}
                className="relative z-10 w-14 h-14 rounded-full bg-white/90 text-brand flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-white transition-transform"
                aria-label={`Watch ${ep.title}`}
              >
                <Play className="w-6 h-6 ml-1 fill-current" />
              </Link>

              {/* Badges on Video Card */}
              <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-navy/80 text-white backdrop-blur-sm border border-white/20">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Privacy-Enhanced Embed
                </span>
              </div>

              <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-black/80 text-white">
                  <Clock className="w-3.5 h-3.5" />
                  {ep.durationMinutes} min
                </span>
                {ep.audioUrl && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-500/90 text-white">
                    <Headphones className="w-3.5 h-3.5" />
                    Audio Ready
                  </span>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {ep.tags.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 text-[11px] font-semibold rounded bg-stone-100 text-ink-2"
                    >
                      {t}
                    </span>
                  ))}
                  {ep.qrateScore && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Qrate {ep.qrateScore}/100
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-ink group-hover:text-brand transition-colors line-clamp-2">
                  <Link href={`/broadcasts/${ep.slug || ep.id}`}>{ep.title}</Link>
                </h3>

                <p className="mt-2 text-sm text-ink-2 line-clamp-2 leading-relaxed">
                  {ep.description}
                </p>
              </div>

              {/* Author and Monograph Info */}
              <div className="pt-4 border-t border-stone-100 space-y-2">
                <div className="flex items-center gap-2 text-xs text-ink-2">
                  <User className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="font-semibold text-ink">{ep.authorName}</span>
                  <span className="text-ink-3">·</span>
                  <span className="truncate">{ep.authorDesignation}</span>
                </div>

                {ep.publicationTitle && (
                  <div className="flex items-center gap-2 text-xs text-ink-3">
                    <BookOpen className="w-3.5 h-3.5 text-brand shrink-0" />
                    <span className="truncate">Discussing: &ldquo;{ep.publicationTitle}&rdquo;</span>
                  </div>
                )}
              </div>

              {/* Card Footer Action */}
              <div className="pt-2">
                <Link
                  href={`/broadcasts/${ep.slug || ep.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-brand bg-brand/5 hover:bg-brand/10 rounded-lg transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Watch Interview & Read Transcript
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {filteredEpisodes.length === 0 && (
        <div className="text-center py-16 px-4 rounded-xl border border-dashed border-stone-200">
          <p className="text-ink-2 text-sm">No broadcast episodes match the selected filter or query.</p>
          <button
            onClick={() => {
              setSelectedTag('All');
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-semibold text-brand hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Upload Media Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-brand" />
                <h2 className="text-lg font-bold text-ink">Publish Broadcast Episode</h2>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-1 rounded-lg text-ink-3 hover:text-ink hover:bg-stone-200/50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                  Interview Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Breakthroughs in Indic Speech Models"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Summary of the academic dialogue..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                    YouTube Video ID or Privacy URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.youtubeId}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = val.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/)([^&?]+)/);
                      setForm({ ...form, youtubeId: match ? match[1] : val });
                    }}
                    placeholder="e.g. M7lc1UVf-VE"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                  <p className="mt-1 text-[11px] text-ink-3">
                    Will be rendered using privacy-enhanced <code>youtube-nocookie.com</code>.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                    Duration (Minutes) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                    Speaker / Author Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                    placeholder="Prof. Ananya Sharma"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                    Academic Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.authorDesignation}
                    onChange={(e) => setForm({ ...form, authorDesignation: e.target.value })}
                    placeholder="Chair of Linguistics, IIT Kanpur"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                  Discussed Publication Title
                </label>
                <input
                  type="text"
                  value={form.publicationTitle}
                  onChange={(e) => setForm({ ...form, publicationTitle: e.target.value })}
                  placeholder="Deep Multi-lingual Sequence Models"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                  Audio Summary (AI generated or edited)
                </label>
                <textarea
                  rows={2}
                  value={form.audioSummary}
                  onChange={(e) => setForm({ ...form, audioSummary: e.target.value })}
                  placeholder="Key summary points for the audio edition..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-2 uppercase tracking-wide mb-1">
                  Full Transcript *
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.transcript}
                  onChange={(e) => setForm({ ...form, transcript: e.target.value })}
                  placeholder="Paste timestamped transcript here: [00:00] Host: Welcome..."
                  className="w-full px-3 py-2 text-sm font-mono text-xs border border-stone-200 rounded-lg text-ink focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 text-sm font-medium text-ink-2 hover:bg-stone-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-brand hover:bg-brand-dark rounded-lg shadow-sm transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {submitting ? 'Publishing...' : 'Publish Episode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
