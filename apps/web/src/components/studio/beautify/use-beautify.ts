'use client';

import * as React from 'react';
import type { Editor } from '@tiptap/react';

export interface BeautifySuggestion {
  id: string;
  type: 'deletion' | 'addition' | 'replacement';
  original: string;
  suggested: string;
  start?: number;
  end?: number;
  reason?: string;
}

export interface UseBeautifyOptions {
  onSuccess?: (beautified: string, suggestions: BeautifySuggestion[]) => void;
  onError?: (err: string) => void;
}

export function useBeautify(options: UseBeautifyOptions = {}) {
  const { onSuccess, onError } = options;

  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [suggestions, setSuggestions] = React.useState<BeautifySuggestion[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState<number>(0);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const requestBeautify = React.useCallback(
    async (text: string, lang: 'auto' | 'hi' | 'en' | 'hinglish' = 'auto') => {
      if (!text.trim()) {
        const err = 'Please enter or dictate text before running Beautify';
        setErrorMessage(err);
        onError?.(err);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const res = await fetch('/api/dictation/beautify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `Beautify request failed (HTTP ${res.status})`);
        }

        const data = await res.json();
        const incomingSuggestions: BeautifySuggestion[] = data.suggestions || [];

        // If no suggestions returned, inform the user text is already clean
        if (incomingSuggestions.length === 0) {
          setErrorMessage('Text is already clean! No disfluencies or grammar issues found.');
        } else {
          setSuggestions(incomingSuggestions);
          setCurrentIndex(0);
        }

        onSuccess?.(data.beautifiedText, incomingSuggestions);
      } catch (err: any) {
        const msg = err?.message || 'Failed to beautify text';
        setErrorMessage(msg);
        onError?.(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [onError, onSuccess]
  );

  const acceptCurrent = React.useCallback(
    (editor: Editor | null) => {
      if (!editor || suggestions.length === 0) return;
      const current = suggestions[currentIndex];
      if (!current) return;

      // Apply suggestion replacement in editor text
      const content = editor.getText();
      if (current.original && content.includes(current.original)) {
        const updated = content.replace(current.original, current.suggested);
        editor.commands.setContent(updated, false);
      }

      // Remove accepted suggestion from queue
      const nextSuggestions = suggestions.filter((_, i) => i !== currentIndex);
      setSuggestions(nextSuggestions);
      if (currentIndex >= nextSuggestions.length) {
        setCurrentIndex(Math.max(0, nextSuggestions.length - 1));
      }
    },
    [currentIndex, suggestions]
  );

  const rejectCurrent = React.useCallback(() => {
    if (suggestions.length === 0) return;
    const nextSuggestions = suggestions.filter((_, i) => i !== currentIndex);
    setSuggestions(nextSuggestions);
    if (currentIndex >= nextSuggestions.length) {
      setCurrentIndex(Math.max(0, nextSuggestions.length - 1));
    }
  }, [currentIndex, suggestions]);

  const acceptAll = React.useCallback(
    (editor: Editor | null, fullBeautifiedText?: string) => {
      if (!editor) return;
      if (fullBeautifiedText) {
        editor.commands.setContent(fullBeautifiedText, false);
      } else {
        let content = editor.getText();
        for (const sug of suggestions) {
          if (sug.original && content.includes(sug.original)) {
            content = content.replace(sug.original, sug.suggested);
          }
        }
        editor.commands.setContent(content, false);
      }
      setSuggestions([]);
      setCurrentIndex(0);
    },
    [suggestions]
  );

  const rejectAll = React.useCallback(() => {
    setSuggestions([]);
    setCurrentIndex(0);
  }, []);

  const nextSuggestion = React.useCallback(() => {
    if (suggestions.length > 0) {
      setCurrentIndex((prev) => (prev + 1) % suggestions.length);
    }
  }, [suggestions.length]);

  const prevSuggestion = React.useCallback(() => {
    if (suggestions.length > 0) {
      setCurrentIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    }
  }, [suggestions.length]);

  return {
    isLoading,
    suggestions,
    currentIndex,
    currentSuggestion: suggestions[currentIndex] || null,
    errorMessage,
    requestBeautify,
    acceptCurrent,
    rejectCurrent,
    acceptAll,
    rejectAll,
    nextSuggestion,
    prevSuggestion,
  };
}
