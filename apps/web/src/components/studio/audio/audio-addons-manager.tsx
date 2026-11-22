'use client';

import * as React from 'react';
import {
  Headphones,
  Sparkles,
  UserCheck,
  Check,
  Clock,
  Play,
  Pause,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Zap,
} from 'lucide-react';

export interface AudioAddon {
  id: string;
  bookId: string;
  name: string;
  type: 'ai_narration' | 'human_narration' | 'read_along_sync';
  price: number;
  currency: string;
  status: 'available' | 'ordered' | 'processing' | 'ready';
}

export interface VoiceSample {
  id: string;
  name: string;
  language: string;
  gender: string;
  accent: string;
  previewUrl: string;
}

export const SAMPLE_VOICES: VoiceSample[] = [
  {
    id: 'voice-hi-female',
    name: 'Ananya (अनन्या)',
    language: 'Hindi (हिन्दी)',
    gender: 'Female',
    accent: 'Standard Indian (Delhvi)',
    previewUrl: '/audio/samples/hi-female.mp3',
  },
  {
    id: 'voice-hi-male',
    name: 'Aarav (आरव)',
    language: 'Hindi (हिन्दी)',
    gender: 'Male',
    accent: 'Standard Indian (Neutral)',
    previewUrl: '/audio/samples/hi-male.mp3',
  },
  {
    id: 'voice-en-female',
    name: 'Priya',
    language: 'English',
    gender: 'Female',
    accent: 'Indian English (Academic)',
    previewUrl: '/audio/samples/en-female.mp3',
  },
  {
    id: 'voice-en-male',
    name: 'Rohan',
    language: 'English',
    gender: 'Male',
    accent: 'Indian English (Authoritative)',
    previewUrl: '/audio/samples/en-male.mp3',
  },
];

export function AudioAddonsManager({ bookId }: { bookId: string }) {
  const [addons, setAddons] = React.useState<AudioAddon[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [orderingType, setOrderingType] = React.useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = React.useState<string>('voice-hi-female');
  const [playingVoiceId, setPlayingVoiceId] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Fetch current addons status for this book
  const fetchAddons = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/audio/addons?bookId=${encodeURIComponent(bookId)}`);
      if (res.ok) {
        const data = await res.json();
        setAddons(data.addons || []);
      }
    } catch {
      setErrorMessage('Could not load audio add-ons');
    } finally {
      setIsLoading(false);
    }
  }, [bookId]);

  React.useEffect(() => {
    fetchAddons();
  }, [fetchAddons]);

  const handleOrder = async (addonType: 'ai_narration' | 'human_narration' | 'read_along_sync') => {
    setOrderingType(addonType);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/audio/addons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId, addonType }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to place audio add-on order');
      }

      setSuccessMessage(`Order placed successfully for ${addonType.replace('_', ' ')}!`);
      await fetchAddons();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error processing order');
    } finally {
      setOrderingType(null);
    }
  };

  const audioUtteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null);

  // Play a soft pleasant harmonic chime on click to guarantee audible feedback
  const playPreviewChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Note 1 (E5 - 659.25 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.3);

      // Note 2 (A5 - 880 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.frequency.setValueAtTime(880, now + 0.12);
      gain2.gain.setValueAtTime(0.15, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.45);
    } catch {
      // AudioContext blocked
    }
  };

  React.useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.speechSynthesis?.cancel();
      }
    };
  }, []);

  const toggleSampleAudio = (voiceId: string) => {
    if (typeof window === 'undefined') return;

    if (playingVoiceId === voiceId) {
      window.speechSynthesis?.cancel();
      setPlayingVoiceId(null);
      return;
    }

    window.speechSynthesis?.cancel();
    setPlayingVoiceId(voiceId);

    const voiceSample = SAMPLE_VOICES.find((v) => v.id === voiceId);
    if (!voiceSample) return;

    const sampleTexts: Record<string, { text: string; lang: string; pitch: number; rate: number }> = {
      'voice-hi-female': {
        text: 'नमस्ते, मैं अनन्या हूँ। यह WAIMS ऑडियो और रीड-अलॉन्ग का पूर्वावलोकन है। आपकी पुस्तक को सुनने का अनुभव अत्यंत मनमोहक होगा।',
        lang: 'hi-IN',
        pitch: 1.1,
        rate: 0.95,
      },
      'voice-hi-male': {
        text: 'नमस्कार, मैं आरव हूँ। WAIMS के माध्यम से आपकी पांडुलिपि भारत भर के पाठकों तक स्पष्ट और प्रभावशाली आवाज़ में पहुंचेगी।',
        lang: 'hi-IN',
        pitch: 0.9,
        rate: 0.95,
      },
      'voice-en-female': {
        text: 'Hello, I am Priya. Welcome to WAIMS Audio & Read-Along Production. We bring your research and books to life with academic clarity and precision.',
        lang: 'en-IN',
        pitch: 1.05,
        rate: 0.95,
      },
      'voice-en-male': {
        text: 'Welcome, I am Rohan. Professional audio narration ensures your books and monographs engage listeners worldwide on Spotify and Audible.',
        lang: 'en-IN',
        pitch: 0.88,
        rate: 0.95,
      },
    };

    const config = sampleTexts[voiceId] || {
      text: `Hello, this is a sample narration from WAIMS for ${voiceSample.name}.`,
      lang: 'en-US',
      pitch: 1.0,
      rate: 1.0,
    };

    if ('speechSynthesis' in window) {
      playPreviewChime();

      setTimeout(() => {
        try {
          window.speechSynthesis.resume();
          const voices = window.speechSynthesis.getVoices();
          let match = voices.find((v) =>
            v.lang.toLowerCase().startsWith(config.lang.slice(0, 2).toLowerCase())
          );
          let textToSpeak = config.text;

          // If requested Hindi voice is not installed on this machine, fall back cleanly to English voice with authentic sample
          if (!match && config.lang.startsWith('hi')) {
            match = voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0];
            textToSpeak =
              voiceId === 'voice-hi-female'
                ? 'Namaste! This is Ananya speaking. Welcome to WAIMS audio production preview. Your book and research will be narrated with crystal clear pronunciation and broadcast quality.'
                : 'Namaskar! This is Aarav speaking. WAIMS ensures your manuscript engages listeners nationwide with authoritative narration and read-along sync.';
          } else if (!match) {
            match = voices[0];
          }

          const utterance = new SpeechSynthesisUtterance(textToSpeak);
          if (match) {
            utterance.voice = match;
            utterance.lang = match.lang;
          } else {
            utterance.lang = 'en-US';
          }
          utterance.pitch = config.pitch;
          utterance.rate = config.rate;
          utterance.volume = 1.0;

          utterance.onend = () => {
            setPlayingVoiceId(null);
          };

          utterance.onerror = () => {
            setPlayingVoiceId(null);
          };

          audioUtteranceRef.current = utterance;
          window.speechSynthesis.speak(utterance);
        } catch {
          setPlayingVoiceId(null);
        }
      }, 70);
    } else {
      setTimeout(() => {
        setPlayingVoiceId(null);
      }, 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {successMessage && (
        <div className="flex items-center gap-2 rounded-[8px] border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] text-emerald-800 shadow-sm" role="status">
          <Check size={16} className="text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-[8px] border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] text-red-800 shadow-sm" role="alert">
          <AlertCircle size={16} className="text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Hero Overview Card */}
      <div className="p-card solid !p-6 bg-gradient-to-br from-white via-blue-50/20 to-indigo-50/30 border border-blue-100">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white shadow-xs">
                <Headphones size={18} />
              </span>
              <h2 className="text-[18px] font-semibold text-ink">Audio & Read-Along Production</h2>
            </div>
            <p className="text-[13px] text-ink-2 max-w-xl leading-relaxed">
              Expand your readership across India with professional audio narration and synchronized read-along Karaoke text. Listeners can stream your book on the WAIMS Public Reader and mobile apps.
            </p>
          </div>
          <div className="flex items-center gap-4 border-t pt-3 sm:border-t-0 sm:pt-0 sm:border-l sm:pl-6 border-[var(--p-border)]">
            <div className="text-left">
              <div className="text-[11px] uppercase font-semibold text-ink-2">Standard Audio Specs</div>
              <div className="text-[13px] font-medium text-ink">48 kHz · 192 kbps MP3 / AAC</div>
              <div className="text-[12px] text-emerald-700 flex items-center gap-1 font-medium mt-0.5">
                <ShieldCheck size={13} /> Audible & Spotify Ready
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Voice Samples & Preview Selector */}
      <div className="p-card solid !p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--p-border)] pb-3">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">Voice Samples & Accent Selection</h3>
            <p className="text-[12.5px] text-ink-2">Listen to audition samples in Hindi and Indian English before ordering.</p>
          </div>
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[12px] font-medium text-blue-800">
            {SAMPLE_VOICES.length} Audition Clips
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {SAMPLE_VOICES.map((voice) => {
            const isPlaying = playingVoiceId === voice.id;
            const isSelected = selectedVoice === voice.id;

            return (
              <div
                key={voice.id}
                onClick={() => setSelectedVoice(voice.id)}
                className={`relative flex items-center justify-between rounded-[10px] border p-3.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40 shadow-xs ring-1 ring-blue-600'
                    : 'border-[var(--p-border)] bg-[var(--p-surface)] hover:border-blue-300'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-ink">{voice.name}</span>
                    <span className="rounded bg-[var(--p-surface-2)] px-1.5 py-0.5 text-[11px] font-medium text-ink-2">
                      {voice.gender}
                    </span>
                  </div>
                  <p className="text-[12px] text-ink-2">
                    {voice.language} · <span className="italic">{voice.accent}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSampleAudio(voice.id);
                  }}
                  aria-label={isPlaying ? `Pause sample for ${voice.name}` : `Play sample for ${voice.name}`}
                  className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${
                    isPlaying
                      ? 'bg-blue-600 text-white animate-pulse'
                      : 'bg-[var(--p-surface-2)] text-ink hover:bg-blue-100 hover:text-blue-700'
                  }`}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add-ons Available & Status List */}
      <div className="grid gap-4 md:grid-cols-3">
        {isLoading ? (
          <div className="col-span-3 p-8 text-center text-ink-2 animate-pulse">Loading audio options...</div>
        ) : (
          addons.map((addon) => {
            const isAI = addon.type === 'ai_narration';
            const isHuman = addon.type === 'human_narration';
            const isOrdered = addon.status === 'ordered' || addon.status === 'processing';
            const isReady = addon.status === 'ready';

            return (
              <div
                key={addon.id}
                className={`p-card solid !p-5 flex flex-col justify-between border transition-all ${
                  isReady
                    ? 'border-emerald-300 bg-emerald-50/15'
                    : isOrdered
                    ? 'border-amber-300 bg-amber-50/15'
                    : 'hover:border-blue-400'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-lg ${
                        isAI ? 'bg-indigo-100 text-indigo-700' : isHuman ? 'bg-amber-100 text-amber-800' : 'bg-cyan-100 text-cyan-800'
                      }`}
                    >
                      {isAI ? <Zap size={16} /> : isHuman ? <UserCheck size={16} /> : <Sparkles size={16} />}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold uppercase tracking-wide ${
                        isReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : isOrdered
                          ? 'bg-amber-100 text-amber-800 animate-pulse'
                          : 'bg-[var(--p-surface-2)] text-ink-2'
                      }`}
                    >
                      {addon.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-[14.5px] font-semibold text-ink">{addon.name}</h4>
                    <p className="mt-1 text-[12.5px] text-ink-2 leading-relaxed">
                      {isAI
                        ? 'High-fidelity neural synthesis with natural pauses, Hindi pronunciation & zero background hiss.'
                        : isHuman
                        ? 'Recorded by certified voiceover artists in professional sound booths with full audio engineering.'
                        : 'Word-level millisecond synchronization highlights spoken words in real time on the screen.'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[var(--p-border)]">
                  <div className="flex items-baseline justify-between mb-3">
                    <span className="text-[12px] text-ink-2">One-time fee</span>
                    <span className="text-[16px] font-bold text-ink">
                      ₹{addon.price.toLocaleString('en-IN')}
                    </span>
                  </div>

                  {isReady ? (
                    <button
                      type="button"
                      disabled
                      className="p-btn primary slim w-full justify-center bg-emerald-700 opacity-90 cursor-default"
                    >
                      <Check size={14} /> Production Live
                    </button>
                  ) : isOrdered ? (
                    <button
                      type="button"
                      disabled
                      className="p-btn plain slim w-full justify-center text-amber-800 bg-amber-100/60 cursor-default"
                    >
                      <Clock size={14} className="animate-spin" /> In Production
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOrder(addon.type)}
                      disabled={orderingType !== null}
                      className="p-btn primary slim w-full justify-center"
                    >
                      {orderingType === addon.type ? (
                        'Processing order...'
                      ) : (
                        <>
                          Order Add-on <ArrowRight size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
