'use client';

import * as React from 'react';

export type DictationLanguage = 'auto' | 'hi' | 'en';
export type DictationStatus =
  | 'idle'
  | 'requesting_permission'
  | 'connecting'
  | 'listening'
  | 'offline'
  | 'error';

export interface VoiceCommandEvent {
  name:
    | 'new_paragraph'
    | 'full_stop'
    | 'comma'
    | 'question_mark'
    | 'heading'
    | 'delete_that'
    | 'undo'
    | 'stop_dictation'
    | string;
}

export interface UseDictationOptions {
  projectId?: string;
  onFinalText?: (text: string, lang: string) => void;
  onPartialText?: (text: string, lang: string) => void;
  onCommand?: (name: string) => void;
  onError?: (err: string) => void;
}

const CONSENT_KEY = 'waims_dictation_consent';

export function useDictation(options: UseDictationOptions = {}) {
  const { projectId = 'default-project', onFinalText, onPartialText, onCommand, onError } = options;

  const [status, setStatus] = React.useState<DictationStatus>('idle');
  const [hasConsent, setHasConsent] = React.useState<boolean>(false);
  const [language, setLanguage] = React.useState<DictationLanguage>('auto');
  const [partialText, setPartialText] = React.useState<string>('');
  const [lastFinalText, setLastFinalText] = React.useState<string>('');
  const [audioLevel, setAudioLevel] = React.useState<number>(0);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const socketRef = React.useRef<WebSocket | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const animFrameRef = React.useRef<number | null>(null);

  // Check consent from localStorage
  React.useEffect(() => {
    try {
      const consent = localStorage.getItem(CONSENT_KEY);
      if (consent === 'granted') {
        setHasConsent(true);
      }
    } catch {
      // ignore SSR or storage disabled
    }
  }, []);

  const grantConsent = React.useCallback(() => {
    try {
      localStorage.setItem(CONSENT_KEY, 'granted');
    } catch {
      // ignore
    }
    setHasConsent(true);
  }, []);

  const stopDictation = React.useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    setAudioLevel(0);
    setPartialText('');
    setStatus('idle');
  }, []);

  const startDictation = React.useCallback(async () => {
    if (status === 'listening' || status === 'connecting') {
      return;
    }

    setErrorMessage(null);
    setStatus('requesting_permission');

    // Step 1: Ensure browser supports MediaDevices
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const err = 'Microphone access is not supported on this browser';
      setErrorMessage(err);
      setStatus('error');
      onError?.(err);
      return;
    }

    let mediaStream: MediaStream;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = mediaStream;
    } catch (err: any) {
      const msg = err?.name === 'NotAllowedError' ? 'Microphone permission denied' : 'Could not access microphone';
      setErrorMessage(msg);
      setStatus('error');
      onError?.(msg);
      return;
    }

    setStatus('connecting');

    // Step 2: Request ephemeral token from Next.js API
    let tokenData: { token: string; wsUrl: string };
    try {
      const res = await fetch('/api/dictation/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) {
        throw new Error(`Failed to obtain dictation token (HTTP ${res.status})`);
      }
      tokenData = await res.json();
    } catch (err: any) {
      const msg = err?.message || 'Dictation service unavailable';
      setErrorMessage(msg);
      setStatus('offline');
      stopDictation();
      onError?.(msg);
      return;
    }

    // Step 3: Establish WebSocket connection
    try {
      const ws = new WebSocket(tokenData.wsUrl);
      socketRef.current = ws;
      ws.binaryType = 'arraybuffer';

      ws.onopen = () => {
        // Send initial handshake
        ws.send(JSON.stringify({ token: tokenData.token, lang: language }));
      };

      ws.onmessage = (event) => {
        try {
          if (typeof event.data === 'string') {
            const data = JSON.parse(event.data);
            if (data.type === 'ready') {
              setStatus('listening');
            } else if (data.type === 'partial') {
              const p = data.text || '';
              setPartialText(p);
              onPartialText?.(p, data.lang || language);
            } else if (data.type === 'final') {
              const f = data.text || '';
              if (f.trim()) {
                setLastFinalText(f);
                setPartialText('');
                onFinalText?.(f, data.lang || language);
              }
            } else if (data.type === 'command') {
              const cmdName = data.name;
              if (cmdName === 'stop_dictation') {
                stopDictation();
              } else {
                onCommand?.(cmdName);
              }
            } else if (data.type === 'error') {
              setErrorMessage(data.message || 'Worker error');
              if (data.code === 503) {
                setStatus('offline');
              }
            }
          }
        } catch {
          // ignore parsing error
        }
      };

      ws.onerror = () => {
        setErrorMessage('Could not connect to streaming worker');
        setStatus('offline');
        stopDictation();
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'listening' || prev === 'connecting' ? 'idle' : prev));
      };

      // Step 4: Setup AudioContext to pipe 16 kHz PCM audio
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(mediaStream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);

        // Calculate RMS audio level for UI indicator
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i]! * inputData[i]!;
        }
        const rms = Math.sqrt(sum / inputData.length);
        setAudioLevel(Math.min(1, rms * 4));

        // Convert Float32Array [-1.0, 1.0] to signed Int16Array [-32768, 32767]
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]!));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }

        ws.send(pcm16.buffer);
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);
    } catch (err: any) {
      const msg = err?.message || 'WebSocket connection error';
      setErrorMessage(msg);
      setStatus('offline');
      stopDictation();
      onError?.(msg);
    }
  }, [projectId, language, onFinalText, onPartialText, onCommand, onError, status, stopDictation]);

  const toggleDictation = React.useCallback(() => {
    if (status === 'listening' || status === 'connecting' || status === 'requesting_permission') {
      stopDictation();
    } else {
      startDictation();
    }
  }, [status, startDictation, stopDictation]);

  // Clean up on unmount
  React.useEffect(() => {
    return () => {
      stopDictation();
    };
  }, [stopDictation]);

  return {
    status,
    hasConsent,
    grantConsent,
    language,
    setLanguage,
    audioLevel,
    partialText,
    lastFinalText,
    errorMessage,
    startDictation,
    stopDictation,
    toggleDictation,
  };
}
