'use client';

import { useState, useRef, useEffect } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, X, Radio } from 'lucide-react';

export interface AudioTrackInfo {
  id: string;
  title: string;
  authorName?: string;
  format?: 'ai' | 'human' | 'read_along' | 'summary' | 'broadcast';
  sampleUrl?: string;
  durationMinutes?: number;
}

interface MiniAudioPlayerProps {
  track: AudioTrackInfo | null;
  onClose: () => void;
}

export function MiniAudioPlayer({ track, onClose }: MiniAudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(180); // Default 3 min sample
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (track) {
      setIsPlaying(true);
      setCurrentTime(0);
      if (audioRef.current) {
        audioRef.current.playbackRate = playbackRate;
        audioRef.current.play().catch(() => {
          // Browser autoplay restriction, fallback gracefully
          setIsPlaying(false);
        });
      }
    } else {
      setIsPlaying(false);
    }
  }, [track, playbackRate]);

  if (!track) return null;

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      // OWASP / Business rule: Paid preview limited to 5-minute free sample (300 seconds)
      if (audioRef.current.currentTime >= 300) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
      setDuration(Math.min(300, audioRef.current.duration)); // cap sample at 5 mins
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const cyclePlaybackRate = () => {
    const rates = [0.75, 1, 1.25, 1.5, 2];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    const nextRate = rates[nextIdx] ?? 1;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const sampleAudioUrl = track.sampleUrl || 'https://actions.google.com/sounds/v1/ambiences/rain_heavy.ogg';

  return (
    <div
      role="region"
      aria-label="Audio preview player"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-4xl rounded-[16px] border border-[var(--p-border)] bg-[var(--p-surface)]/95 p-4 shadow-2xl backdrop-blur-md transition-all sm:bottom-6"
    >
      <audio
        ref={audioRef}
        src={sampleAudioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="flex flex-col gap-3">
        {/* Top Info Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-accent text-white shadow-sm">
              <Radio size={18} className={isPlaying ? 'animate-pulse' : ''} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="p-badge warn text-[10px] uppercase tracking-wider">Free Sample</span>
                <span className="truncate text-[13.5px] font-semibold text-ink">{track.title}</span>
              </div>
              <p className="truncate text-[12px] text-ink-2">{track.authorName || 'WAIMS Publication'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-none">
            {/* Speed Rate Button */}
            <button
              type="button"
              onClick={cyclePlaybackRate}
              className="rounded-[8px] border border-[var(--p-border)] px-2 py-1 font-mono text-[11.5px] font-semibold text-ink hover:bg-[var(--p-hover)]"
              title="Cycle playback speed"
            >
              {playbackRate}x
            </button>

            {/* Mute Button */}
            <button
              type="button"
              onClick={toggleMute}
              className="rounded-[8px] p-1.5 text-ink-2 hover:bg-[var(--p-hover)] hover:text-ink"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-[8px] p-1.5 text-ink-2 hover:bg-[var(--p-hover)] hover:text-ink"
              aria-label="Close audio player"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Scrub Bar & Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="grid h-9 w-9 flex-none place-items-center rounded-full bg-ink text-[var(--p-surface)] transition-transform hover:scale-105"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
              }
            }}
            className="text-ink-2 hover:text-ink"
            aria-label="Rewind 10 seconds"
            title="Rewind 10s"
          >
            <RotateCcw size={16} />
          </button>

          <span className="w-10 text-right font-mono text-[11.5px] text-ink-3">
            {formatSeconds(currentTime)}
          </span>

          <input
            type="range"
            min={0}
            max={duration || 180}
            value={currentTime}
            onChange={handleSeek}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-accent dark:bg-slate-700"
            aria-label="Audio progress"
          />

          <span className="w-10 font-mono text-[11.5px] text-ink-3">
            {formatSeconds(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
