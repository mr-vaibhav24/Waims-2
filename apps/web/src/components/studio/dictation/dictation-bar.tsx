'use client';

import * as React from 'react';
import { Mic, MicOff, Volume2, HelpCircle, Shield, AlertCircle, X, Check, Globe, ChevronDown } from 'lucide-react';
import { useDictation, type DictationLanguage } from './use-dictation';

export interface DictationBarProps {
  projectId?: string;
  onInsertText: (text: string) => void;
  onExecuteCommand: (command: string) => void;
}

export const LANGUAGES: { id: DictationLanguage; label: string; desc: string; badge: string }[] = [
  { id: 'auto', label: 'Auto (Hinglish)', desc: 'Hindi & English mixed speech', badge: 'Auto' },
  { id: 'hi', label: 'हिन्दी (Hindi)', desc: 'शुद्ध देवनागरी लिपि', badge: 'हि' },
  { id: 'en', label: 'English', desc: 'Indian English transcription', badge: 'EN' },
];

export const VOICE_COMMANDS = [
  { en: 'new paragraph', hi: 'नया पैराग्राफ', desc: 'Starts a new paragraph' },
  { en: 'full stop', hi: 'पूर्ण विराम', desc: 'Inserts a period / पूर्ण विराम' },
  { en: 'comma', hi: 'अल्पविराम', desc: 'Inserts a comma' },
  { en: 'question mark', hi: 'प्रश्न चिह्न', desc: 'Inserts a question mark' },
  { en: 'heading', hi: 'हेडिंग', desc: 'Formats current block as heading' },
  { en: 'delete that', hi: 'हटाओ', desc: 'Deletes the preceding phrase' },
  { en: 'undo', hi: 'वापस लो', desc: 'Undoes last edit' },
  { en: 'stop dictation', hi: 'रोकें', desc: 'Ends voice streaming' },
];

export function DictationBar({ projectId, onInsertText, onExecuteCommand }: DictationBarProps) {
  const [showConsentModal, setShowConsentModal] = React.useState(false);
  const [showCommandsModal, setShowCommandsModal] = React.useState(false);
  const [langOpen, setLangOpen] = React.useState(false);
  const langRef = React.useRef<HTMLDivElement>(null);

  const dictation = useDictation({
    projectId,
    onFinalText: (text) => {
      onInsertText(text);
    },
    onCommand: (command) => {
      onExecuteCommand(command);
    },
  });

  const {
    status,
    hasConsent,
    grantConsent,
    language,
    setLanguage,
    audioLevel,
    partialText,
    errorMessage,
    startDictation,
    stopDictation,
  } = dictation;

  const handleMicClick = () => {
    if (status === 'listening' || status === 'connecting') {
      stopDictation();
    } else {
      if (!hasConsent) {
        setShowConsentModal(true);
      } else {
        startDictation();
      }
    }
  };

  const handleConsentConfirm = () => {
    grantConsent();
    setShowConsentModal(false);
    startDictation();
  };

  // Keyboard shortcut: Ctrl+Space, Shift+Space, or Ctrl+Shift+D
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept normal typing in text inputs unless modifier keys are pressed
      if (
        ((e.ctrlKey || e.metaKey) && e.code === 'Space') ||
        (e.shiftKey && e.code === 'Space' && (e.ctrlKey || e.metaKey)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd'))
      ) {
        e.preventDefault();
        handleMicClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasConsent, status]);

  // Click outside to close language dropdown
  React.useEffect(() => {
    if (!langOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [langOpen]);

  const isListening = status === 'listening';
  const isConnecting = status === 'connecting' || status === 'requesting_permission';
  const currentLang = LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0]!;

  return (
    <div className="relative">
      {/* Dictation Control Pill */}
      <div
        className={`flex items-center gap-2 rounded-[10px] border px-2 py-1 transition-all ${
          isListening
            ? 'border-blue-500 bg-blue-50/50 shadow-sm'
            : 'border-[var(--p-border)] bg-[var(--p-surface)] text-ink'
        }`}
        role="region"
        aria-label="Voice Dictation"
      >
        {/* Mic Toggle Button */}
        <button
          type="button"
          onClick={handleMicClick}
          aria-label={isListening ? 'Stop dictation (Ctrl+Space)' : 'Start dictation (Ctrl+Space)'}
          title={isListening ? 'Stop dictation (Ctrl+Space)' : 'Start dictation (Ctrl+Space)'}
          className={`relative grid h-7 w-7 place-items-center rounded-[7px] transition-all ${
            isListening
              ? 'bg-[#1D41BD] text-white shadow-sm ring-2 ring-blue-400/40'
              : isConnecting
              ? 'animate-pulse bg-blue-100 text-blue-700'
              : 'text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink'
          }`}
        >
          {isListening ? (
            <>
              <Mic size={15} className="animate-pulse text-white" />
              {/* Dynamic pulse ring based on RMS audio level */}
              <span
                className="absolute inset-0 rounded-[7px] border-2 border-blue-400 opacity-60"
                style={{
                  transform: `scale(${1 + audioLevel * 0.5})`,
                  transition: 'transform 75ms ease-out',
                }}
              />
            </>
          ) : (
            <MicOff size={15} />
          )}
        </button>

        {/* Custom Sleek Language Selector Dropdown */}
        <div ref={langRef} className="relative">
          <button
            type="button"
            onClick={() => !isListening && setLangOpen((prev) => !prev)}
            disabled={isListening}
            aria-expanded={langOpen}
            aria-haspopup="listbox"
            aria-label={`Dictation language: ${currentLang.label}`}
            className={`flex items-center gap-1.5 rounded-[7px] px-2 py-1 text-[12px] font-medium transition-all ${
              langOpen
                ? 'bg-[var(--p-surface-2)] text-ink ring-1 ring-blue-500/30'
                : 'text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Globe size={13} className="text-blue-600/80" aria-hidden="true" />
            <span className="font-medium text-ink">{currentLang.label}</span>
            <ChevronDown
              size={12}
              className={`text-ink-2/70 transition-transform duration-200 ${langOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Floating Dropdown Panel */}
          {langOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] p-1.5 shadow-xl backdrop-blur-lg animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-2">
                Recognition dialect
              </div>
              {LANGUAGES.map((item) => {
                const active = item.id === language;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setLanguage(item.id);
                      setLangOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left transition-colors ${
                      active ? 'bg-blue-50 text-blue-900 font-medium' : 'text-ink hover:bg-[var(--p-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 place-items-center rounded-md bg-[var(--p-surface-2)] text-[11px] font-bold text-ink-2">
                        {item.badge}
                      </span>
                      <div className="flex flex-col">
                        <span className="text-[12.5px] leading-tight">{item.label}</span>
                        <span className="text-[11px] text-ink-2">{item.desc}</span>
                      </div>
                    </div>
                    {active && <Check size={14} className="text-blue-600 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Whisper Flow Animated Voice Vibe Equalizer Waveform */}
        {isListening && (
          <div className="flex items-center gap-1.5 rounded-full bg-blue-100/80 border border-blue-200 px-2 py-0.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
            </span>
            <span className="text-[10.5px] font-bold text-blue-800 tracking-wider uppercase">Live</span>
            <div className="flex items-center gap-[2.5px] h-4 px-1" aria-hidden="true">
              <span className="w-1 rounded-full bg-blue-600 transition-all duration-75" style={{ height: `${Math.max(4, Math.min(16, 4 + audioLevel * 14))}px` }} />
              <span className="w-1 rounded-full bg-blue-600 transition-all duration-75" style={{ height: `${Math.max(6, Math.min(18, 6 + audioLevel * 20))}px` }} />
              <span className="w-1 rounded-full bg-blue-600 transition-all duration-75" style={{ height: `${Math.max(8, Math.min(22, 8 + audioLevel * 26))}px` }} />
              <span className="w-1 rounded-full bg-blue-600 transition-all duration-75" style={{ height: `${Math.max(6, Math.min(18, 6 + audioLevel * 20))}px` }} />
              <span className="w-1 rounded-full bg-blue-600 transition-all duration-75" style={{ height: `${Math.max(4, Math.min(16, 4 + audioLevel * 14))}px` }} />
            </div>
          </div>
        )}

        {/* Voice Commands Help Trigger */}
        <button
          type="button"
          onClick={() => setShowCommandsModal(true)}
          aria-label="View voice commands"
          title="Voice commands guide"
          className="grid h-6 w-6 place-items-center rounded-[5px] text-ink-2/70 transition-colors hover:bg-[var(--p-surface-2)] hover:text-ink"
        >
          <HelpCircle size={13} />
        </button>
      </div>

      {/* Real-time Streaming Partial Transcript Banner */}
      {isListening && partialText && (
        <div
          className="absolute left-0 top-full z-40 mt-1 max-w-md rounded-[8px] border border-blue-200 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <p className="text-[12.5px] italic text-ink-2">
            <span className="mr-1.5 font-sans not-italic text-blue-600">● Live:</span>
            {partialText}
          </p>
        </div>
      )}

      {/* Offline Worker Warning Banner */}
      {status === 'offline' && (
        <div
          className="absolute left-0 top-full z-40 mt-1 flex items-center gap-1.5 rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12px] text-amber-800 shadow-sm"
          role="alert"
        >
          <AlertCircle size={13} className="text-amber-600" />
          <span>Worker streaming offline. Local typing remains active.</span>
        </div>
      )}

      {/* Error Banner */}
      {status === 'error' && errorMessage && (
        <div
          className="absolute left-0 top-full z-40 mt-1 flex items-center gap-1.5 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-1 text-[12px] text-red-800 shadow-sm"
          role="alert"
        >
          <AlertCircle size={13} className="text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Voice Commands Popover Modal */}
      {showCommandsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="p-card solid w-full max-w-md !p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--p-border)]">
              <div className="flex items-center gap-2">
                <Volume2 size={18} className="text-blue-600" />
                <h3 className="text-[15px] font-semibold text-ink">Spoken Voice Commands</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCommandsModal(false)}
                aria-label="Close voice commands modal"
                className="grid h-7 w-7 place-items-center rounded-[6px] text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>

            <p className="pt-3 text-[13px] text-ink-2">
              Speak naturally in Hindi, English, or mixed Hinglish. Say any command to control the document:
            </p>

            <div className="mt-3 max-h-64 overflow-y-auto rounded-[8px] border border-[var(--p-border)]">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-[var(--p-surface-2)] text-ink-2">
                  <tr>
                    <th className="px-3 py-1.5 font-medium">English Phrase</th>
                    <th className="px-3 py-1.5 font-medium">Hindi (देवनागरी)</th>
                    <th className="px-3 py-1.5 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)]">
                  {VOICE_COMMANDS.map((cmd) => (
                    <tr key={cmd.en} className="hover:bg-blue-50/40">
                      <td className="px-3 py-1.5 font-mono text-[11.5px] text-ink font-semibold">"{cmd.en}"</td>
                      <td className="px-3 py-1.5 text-ink">"{cmd.hi}"</td>
                      <td className="px-3 py-1.5 text-ink-2">{cmd.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between pt-2 border-t border-[var(--p-border)] text-[12px] text-ink-2">
              <span>Shortcut: <kbd className="rounded border bg-[var(--p-surface-2)] px-1.5 py-0.5 font-mono text-[11px]">Ctrl+Shift+D</kbd></span>
              <button
                type="button"
                onClick={() => setShowCommandsModal(false)}
                className="p-btn primary slim"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DPDP Privacy & Consent Dialog Modal */}
      {showConsentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="p-card solid w-full max-w-md !p-5 shadow-xl">
            <div className="flex items-center gap-2.5 pb-2 text-ink">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-blue-100 text-blue-700">
                <Shield size={20} />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold">Microphone Consent (DPDP Act 2023)</h3>
                <p className="text-[12px] text-ink-2">In-Memory Audio Processing</p>
              </div>
            </div>

            <div className="space-y-2 py-3 text-[13px] leading-relaxed text-ink-2">
              <p>
                WAIMS 2.0 voice dictation processes your spoken audio strictly in RAM on private WAIMS AI workers to generate text.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[12.5px]">
                <li>Audio is streamed over secure WebSocket and discarded immediately after transcription.</li>
                <li>Your voice recording is never saved to disk and never transmitted to third-party cloud providers.</li>
                <li>You can stop or mute dictation at any time.</li>
              </ul>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 pt-3 border-t border-[var(--p-border)]">
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="p-btn plain slim"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConsentConfirm}
                className="p-btn primary slim flex items-center gap-1.5"
              >
                <Check size={14} />
                Allow & Start Dictating
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
