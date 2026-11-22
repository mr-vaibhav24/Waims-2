'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PublishedBroadcastEpisode } from '@waims/types';
import {
  Play,
  Clock,
  User,
  BookOpen,
  ShieldCheck,
  Search,
  Share2,
  Check,
  Sparkles,
  Volume2,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface BroadcastDetailViewProps {
  episode: PublishedBroadcastEpisode;
}

export function BroadcastDetailView({ episode }: BroadcastDetailViewProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'chapters' | 'transcript' | 'summary'>('chapters');
  const [transcriptSearch, setTranscriptSearch] = useState<string>('');
  const [currentChapterIndex, setCurrentChapterIndex] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Split transcript into timestamped paragraphs
  const transcriptLines = episode.transcript.split('\n').filter((l) => l.trim().length > 0);

  // Filter transcript lines based on search
  const filteredTranscript = transcriptLines.filter((line) =>
    !transcriptSearch.trim() || line.toLowerCase().includes(transcriptSearch.toLowerCase())
  );

  return (
    <div className="space-y-10">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-ink-3">
        <Link href="/" className="hover:text-ink transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
        <Link href="/broadcasts" className="hover:text-ink transition-colors">Broadcasts</Link>
        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
        <span className="text-ink truncate max-w-xs">{episode.title}</span>
      </nav>

      {/* Main Grid: Video Player + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Video Embed & Interactive Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Privacy-Enhanced YouTube Player Box */}
          <div className="relative aspect-video rounded-2xl bg-navy overflow-hidden shadow-xl border border-stone-200">
            {isPlaying ? (
              <iframe
                title={episode.title}
                src={`https://www.youtube-nocookie.com/embed/${episode.youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="relative w-full h-full flex items-center justify-center">
                {/* Poster Background */}
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-60"
                  style={{
                    backgroundImage: `url(https://img.youtube.com/vi/${episode.youtubeId}/maxresdefault.jpg)`,
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/40 to-black/30" />

                {/* Privacy Badge on Top */}
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-navy/90 text-white backdrop-blur-md border border-white/20">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    Privacy-Enhanced Embed (No tracking until play)
                  </span>
                </div>

                {/* Big Center Play Trigger */}
                <button
                  onClick={() => setIsPlaying(true)}
                  className="group relative z-10 flex flex-col items-center gap-3 transition-transform hover:scale-105"
                  aria-label={`Play broadcast video: ${episode.title}`}
                >
                  <div className="w-20 h-20 rounded-full bg-white text-brand flex items-center justify-center shadow-2xl group-hover:bg-brand group-hover:text-white transition-colors">
                    <Play className="w-8 h-8 ml-1 fill-current" />
                  </div>
                  <span className="text-xs font-semibold text-white tracking-wide uppercase px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm">
                    Click to Load & Play Video
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Episode Title & Metadata Header */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {episode.tags.map((t) => (
                <span key={t} className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-stone-100 text-ink-2">
                  {t}
                </span>
              ))}
              {episode.qrateScore && (
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Qrate {episode.qrateScore}/100 Certified
                </span>
              )}
              <span className="text-xs text-ink-3 ml-auto flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {episode.durationMinutes} min
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-ink">
              {episode.title}
            </h1>

            <p className="text-sm md:text-base text-ink-2 leading-relaxed">
              {episode.description}
            </p>
          </div>

          {/* Interactive Multi-Tab Section (Chapters, Searchable Transcript, AI Summary) */}
          <div className="rounded-xl border border-stone-200/80 bg-surface overflow-hidden shadow-sm">
            {/* Tab Header */}
            <div className="flex items-center border-b border-stone-200 bg-stone-50/80 px-4">
              <button
                onClick={() => setActiveTab('chapters')}
                className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
                  activeTab === 'chapters'
                    ? 'border-brand text-brand bg-white'
                    : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                <Clock className="w-4 h-4" />
                Chapters ({episode.chapters.length})
              </button>

              <button
                onClick={() => setActiveTab('transcript')}
                className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
                  activeTab === 'transcript'
                    ? 'border-brand text-brand bg-white'
                    : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Searchable Transcript
              </button>

              <button
                onClick={() => setActiveTab('summary')}
                className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
                  activeTab === 'summary'
                    ? 'border-brand text-brand bg-white'
                    : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                AI Audio Summary
              </button>
            </div>

            {/* Tab Body */}
            <div className="p-5">
              {/* Chapters Tab */}
              {activeTab === 'chapters' && (
                <div className="space-y-3">
                  <p className="text-xs text-ink-3">
                    Click any chapter to view discussion markers and timestamp notes:
                  </p>
                  <div className="divide-y divide-stone-100">
                    {episode.chapters.map((ch, idx) => (
                      <div
                        key={idx}
                        onClick={() => setCurrentChapterIndex(idx)}
                        className={`py-3 px-3 rounded-lg flex items-center justify-between cursor-pointer transition-all ${
                          currentChapterIndex === idx ? 'bg-brand/5 border-l-4 border-brand' : 'hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-stone-100 text-ink-2 text-xs flex items-center justify-center font-semibold">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-medium text-ink">{ch.title}</span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-brand px-2 py-0.5 rounded bg-brand/5">
                          {ch.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Transcript Tab */}
              {activeTab === 'transcript' && (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" />
                    <input
                      type="search"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      placeholder="Search within interview transcript..."
                      className="w-full pl-10 pr-4 py-2 text-xs bg-white border border-stone-200 rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>

                  <div className="space-y-3 max-h-96 overflow-y-auto pr-2 text-sm leading-relaxed text-ink-2 font-mono text-xs bg-stone-50 p-4 rounded-lg border border-stone-200">
                    {filteredTranscript.map((line, idx) => {
                      const matchTime = line.match(/^(\[\d{2}:\d{2}\])\s*(.*)$/);
                      const timeTag = matchTime ? matchTime[1] : '';
                      const content = matchTime ? matchTime[2] : line;

                      return (
                        <p key={idx} className="space-x-2">
                          {timeTag && (
                            <span className="font-semibold text-brand shrink-0">{timeTag}</span>
                          )}
                          <span>{content}</span>
                        </p>
                      );
                    })}

                    {filteredTranscript.length === 0 && (
                      <p className="text-center py-6 text-ink-3">No lines match &ldquo;{transcriptSearch}&rdquo;</p>
                    )}
                  </div>
                </div>
              )}

              {/* AI Audio Summary Tab */}
              {activeTab === 'summary' && (
                <div className="space-y-5">
                  {episode.audioUrl && (
                    <div className="p-4 rounded-xl bg-navy text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-amber-400">
                          <Volume2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                            Audio Edition & Synthesis
                          </p>
                          <p className="text-sm font-medium text-white/90">
                            Narrated summary & podcast audio
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-white/70">Speed:</span>
                        {[1.0, 1.25, 1.5].map((spd) => (
                          <button
                            key={spd}
                            onClick={() => setPlaybackSpeed(spd)}
                            className={`px-2 py-0.5 text-xs rounded font-medium transition-colors ${
                              playbackSpeed === spd ? 'bg-amber-400 text-navy font-bold' : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {episode.audioSummary && (
                    <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 text-amber-950 text-sm leading-relaxed space-y-2">
                      <div className="flex items-center gap-2 font-bold text-amber-900 text-xs uppercase tracking-wide">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        AI Synthesis Overview
                      </div>
                      <p>{episode.audioSummary}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-ink-2">Key Discussion Takeaways</h3>
                    <ul className="space-y-2">
                      {episode.keyTakeaways.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-ink-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Speaker & Publication Cards */}
        <aside className="space-y-6">
          {/* Author Card */}
          <div className="p-5 rounded-2xl bg-surface border border-stone-200/80 shadow-sm space-y-4">
            <span className="eyebrow">Featured Scholar</span>
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-brand/10 text-brand flex items-center justify-center font-bold text-lg shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">{episode.authorName}</h3>
                <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">{episode.authorDesignation}</p>
              </div>
            </div>

            <Link
              href={`/authors/${episode.authorId}`}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-brand bg-brand/5 hover:bg-brand/10 rounded-lg transition-colors"
            >
              View Author Profile & Books
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Linked Publication Card */}
          {episode.publicationTitle && (
            <div className="p-5 rounded-2xl bg-surface border border-stone-200/80 shadow-sm space-y-3">
              <span className="eyebrow">Discussed Publication</span>
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-ink leading-snug">
                  {episode.publicationTitle}
                </h4>
                {episode.qrateScore && (
                  <div className="flex items-center gap-2 text-xs text-emerald-800">
                    <span className="px-2 py-0.5 rounded font-semibold bg-emerald-50 border border-emerald-200">
                      Qrate {episode.qrateScore}/100
                    </span>
                    <span>Assessor Confirmed</span>
                  </div>
                )}
              </div>

              {episode.publicationId && (
                <Link
                  href={`/books/${episode.publicationId}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-navy hover:bg-navy-light rounded-lg transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Read Full Publication
                </Link>
              )}
            </div>
          )}

          {/* Share Box */}
          <div className="p-5 rounded-2xl bg-surface border border-stone-200/80 shadow-sm space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-3">Share Episode</h4>
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-ink bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
