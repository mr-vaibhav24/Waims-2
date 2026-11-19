'use client';

import * as React from 'react';
import { Mic, MicOff, Volume2, HelpCircle, Shield, AlertCircle, X, Check, Globe } from 'lucide-react';
import { useDictation, type DictationLanguage } from './use-dictation';

export interface DictationBarProps {
  projectId?: string;
  onInsertText: (text: string) => void;
  onExecuteCommand: (command: string) => void;
}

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

  // Keyboard shortcut: Ctrl+Shift+D or Cmd+Shift+D
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        handleMicClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasConsent, status]);

  const isListening = status === 'listening';
  const isConnecting = status === 'connecting' || status === 'requesting_permission';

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
          aria-label={isListening ? 'Stop dictation (Ctrl+Shift+D)' : 'Start dictation (Ctrl+Shift+D)'}
          title={isListening ? 'Stop dictation (Ctrl+Shift+D)' : 'Start dictation (Ctrl+Shift+D)'}
          className={`relative grid h-7 w-7 place-items-center rounded-[7px] transition-all ${
            isListening
              ? 'bg-[#1D41BD] text-white shadow-sm'
              : isConnecting
              ? 'animate-pulse bg-blue-100 text-blue-700'
              : 'text-ink-2 hover:bg-[var(--p-surface-2)] hover:text-ink'
          }`}
        >
          {isListening ? (
            <>
              <Mic size={15} className="animate-pulse" />
              {/* Dynamic pulse ring based on RMS audio level */}
              <span
                className="absolute inset-0 rounded-[7px] border border-blue-400 opacity-60"
                style={{
                  transform: `scale(${1 + audioLevel * 0.4})`,
                  transition: 'transform 75ms ease-out',
                }}
              />
            </>
          ) : (
            <MicOff size={15} />
          )}
        </button>

        {/* Language Selector Chip */}
        <div className="flex items-center gap-1 text-[12px] font-medium text-ink-2">
          <Globe size={13} className="text-ink-2/70" aria-hidden="true" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as DictationLanguage)}
            disabled={isListening}
            aria-label="Dictation Language"
            className="rounded-[5px] bg-transparent py-0.5 text-[12px] font-medium text-ink outline-none hover:text-blue-600 focus:ring-1 focus:ring-blue-500"
          >
            <option value="auto">Auto (Hinglish)</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="en">English</option>
          </select>
        </div>

        {/* Live Status / Audio Level Bar */}
        {isListening && (
          <div className="flex items-center gap-1.5 px-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            <div className="flex h-3 w-12 items-center gap-0.5 overflow-hidden rounded-full bg-blue-100 px-1">
              <div
                className="h-2 rounded-full bg-blue-600 transition-all duration-75"
                style={{ width: `${Math.max(10, audioLevel * 100)}%` }}
              />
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
