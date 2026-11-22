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

function matchVoiceCommand(raw: string): string | null {
  const t = raw.toLowerCase().trim().replace(/[.,!?]$/, '');
  if (t === 'new paragraph' || t === 'नया पैराग्राफ' || t === 'नया पैरा') return 'new_paragraph';
  if (t === 'full stop' || t === 'पूर्ण विराम' || t === 'फुल स्टॉप' || t === 'पूर्णविराम') return 'full_stop';
  if (t === 'comma' || t === 'अल्पविराम' || t === 'कॉमा') return 'comma';
  if (t === 'question mark' || t === 'प्रश्न चिह्न' || t === 'क्वेश्चन मार्क') return 'question_mark';
  if (t === 'heading' || t === 'हेडिंग' || t === 'शीर्षक') return 'heading';
  if (t === 'delete that' || t === 'हटाओ' || t === 'डिलीट') return 'delete_that';
  if (t === 'undo' || t === 'वापस लो' || t === 'अनडू') return 'undo';
  if (t === 'stop dictation' || t === 'रोकें' || t === 'स्टॉप') return 'stop_dictation';
  return null;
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
  const recognitionRef = React.useRef<any>(null);
  const statusRef = React.useRef<DictationStatus>('idle');
  React.useEffect(() => {
    statusRef.current = status;
  }, [status]);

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
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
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

    // Setup live audio meter for the Whisper Flow voice waveform
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(mediaStream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const updateAudioMeter = () => {
          if (!streamRef.current) return;
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          for (let i = 0; i < freqData.length; i++) {
            sum += freqData[i]!;
          }
          const avg = sum / freqData.length / 255;
          setAudioLevel(Math.min(1, avg * 2.8));
          animFrameRef.current = requestAnimationFrame(updateAudioMeter);
        };
        updateAudioMeter();
      }
    } catch {
      // AudioContext meter fallback
    }

    // Step 2: Native Web Speech API (zero-latency, in-browser, works on Chrome/Edge/Safari/Android)
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        recognitionRef.current = rec;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.lang = language === 'hi' ? 'hi-IN' : language === 'en' ? 'en-IN' : 'hi-IN';

        rec.onstart = () => {
          setStatus('listening');
        };

        rec.onresult = (event: any) => {
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const res = event.results[i];
            const transcript = res[0]?.transcript?.trim();
            if (!transcript) continue;

            if (res.isFinal) {
              const matchedCmd = matchVoiceCommand(transcript);
              if (matchedCmd) {
                if (matchedCmd === 'stop_dictation') {
                  stopDictation();
                } else {
                  onCommand?.(matchedCmd);
                }
              } else {
                onFinalText?.(transcript, language);
                setLastFinalText(transcript);
              }
              setPartialText('');
            } else {
              setPartialText(transcript);
              onPartialText?.(transcript, language);
            }
          }
        };

        rec.onerror = (e: any) => {
          if (e.error === 'no-speech') return;
          if (e.error === 'not-allowed') {
            setErrorMessage('Microphone permission blocked in browser settings.');
            setStatus('error');
            stopDictation();
          }
        };

        rec.onend = () => {
          if (recognitionRef.current && statusRef.current === 'listening') {
            try {
              rec.start();
            } catch {
              // ignore restart collision
            }
          }
        };

        rec.start();
        return;
      } catch {
        // Fallback to token/websocket
      }
    }

    // Step 3: Fallback to Streaming WebSocket if native Web Speech is absent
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
