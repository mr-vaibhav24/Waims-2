import { Headphones, Sparkles, Volume2, Radio } from 'lucide-react';
import type { AudioBadge } from '@waims/types';

interface AudioBadgeIndicatorProps {
  badge?: AudioBadge | null;
  format?: 'ai' | 'human' | 'read_along' | 'summary' | 'broadcast';
  durationMinutes?: number;
  compact?: boolean;
}

export function AudioBadgeIndicator({ badge, format: propFormat, durationMinutes: propDuration, compact = false }: AudioBadgeIndicatorProps) {
  const format = propFormat || badge?.format || (badge?.hasAudio ? 'human' : undefined);
  const duration = propDuration ?? badge?.durationMinutes;

  if (!format && !badge?.hasAudio) return null;

  const config = {
    human: {
      label: 'Audiobook',
      badgeClass: 'p-badge info',
      icon: Headphones,
      detail: 'Studio Narrated',
    },
    ai: {
      label: 'AI Audio',
      badgeClass: 'p-badge brand',
      icon: Sparkles,
      detail: 'Neural Narration',
    },
    read_along: {
      label: 'Read-along',
      badgeClass: 'p-badge ok',
      icon: Volume2,
      detail: 'Word-synced audio',
    },
    summary: {
      label: 'Audio Summary',
      badgeClass: 'p-badge warn',
      icon: Radio,
      detail: 'Key takeaways',
    },
    broadcast: {
      label: 'Broadcast',
      badgeClass: 'p-badge brand',
      icon: Radio,
      detail: 'Live / Recorded stream',
    },
  }[format || 'human'] || {
    label: 'Audio',
    badgeClass: 'p-badge info',
    icon: Headphones,
    detail: 'Audio available',
  };

  const Icon = config.icon;

  if (compact) {
    return (
      <span className={`${config.badgeClass} inline-flex items-center gap-1`} title={config.detail}>
        <Icon size={11} aria-hidden="true" />
        <span>{config.label}</span>
      </span>
    );
  }

  const formatDuration = (mins?: number) => {
    if (!mins) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) return `${h}h ${m > 0 ? `${m}m` : ''}`.trim();
    return `${m} mins`;
  };

  const durationStr = formatDuration(duration);

  return (
    <div className="inline-flex items-center gap-1.5 text-[11.5px]">
      <span className={`${config.badgeClass} inline-flex items-center gap-1`}>
        <Icon size={12} aria-hidden="true" />
        <span>{config.label}</span>
      </span>
      {durationStr && (
        <span className="font-mono text-ink-3">· {durationStr}</span>
      )}
    </div>
  );
}
