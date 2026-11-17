'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import type { GrammarIssue, CheckTextResponse } from '@waims/types';

export default function GrammarCheckerPage() {
  const params = useParams();
  const bookId = typeof params?.id === 'string' ? params.id : 'monograph-01';

  const [activeLang, setActiveLang] = useState<'en' | 'hi'>('en');
  const [text, setText] = useState(
    'In this chapter, the the results are presented. The author do not agree with the conclusion, and the group of researchers are examining the data .'
  );
  const [report, setReport] = useState<CheckTextResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<GrammarIssue | null>(null);
  const [ignoredWords, setIgnoredWords] = useState<string[]>([]);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const sampleEnglish =
    'In this chapter, the the results are presented. The author do not agree with the conclusion, and the group of researchers are examining the data .';

  const sampleHindi =
    'इस शोध पत्र की प्रस्तावनाा में पर्यावरन और साहित्‍य पर चर्चा है। लड़का लिख रही है। लड़के पढ़ता है। गांधीजी देश के महान नेता था।';

  const handleSwitchLanguage = (lang: 'en' | 'hi') => {
    setActiveLang(lang);
    setText(lang === 'en' ? sampleEnglish : sampleHindi);
    setSelectedIssue(null);
  };

  const runCheck = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/grammar/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          language: activeLang,
          ignoredWords,
        }),
      });

      const data = await res.json();
      if (res.ok && data.data) {
        setReport(data.data);
      }
    } catch {
      // Local fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, [text, activeLang, ignoredWords]);

  const handleApplyReplacement = (issue: GrammarIssue, replacement: string) => {
    const updated = text.slice(0, issue.offset) + replacement + text.slice(issue.offset + issue.length);
    setText(updated);
    setSelectedIssue(null);
    setSuccessToast(`Applied replacement: "${replacement}"`);
    setTimeout(() => setSuccessToast(null), 2500);
  };

  const handleIgnoreWord = async (word: string) => {
    setIgnoredWords(prev => [...prev, word]);
    setSelectedIssue(null);
    setSuccessToast(`Added "${word}" to ignore list`);
    setTimeout(() => setSuccessToast(null), 2500);

    try {
      await fetch('/api/grammar/ignore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word }),
      });
    } catch {
      // Local ignore active
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: '36px auto', padding: '0 24px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#111827' }}>
              Bilingual Grammar & Spell Check
            </h1>
            <span style={{ background: '#f3f4f6', color: '#374151', padding: '3px 10px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
              Book: {bookId}
            </span>
          </div>
          <p style={{ margin: 0, color: '#6b7280', fontSize: 14 }}>
            Real-time spelling, agreement, and style analysis for English and Hindi academic manuscripts.
          </p>
        </div>

        {/* Language selector toggle */}
        <div style={{ display: 'flex', background: '#f3f4f6', padding: 4, borderRadius: 8 }}>
          <button
            onClick={() => handleSwitchLanguage('en')}
            style={{
              padding: '6px 16px',
              borderRadius: 6,
              border: 'none',
              background: activeLang === 'en' ? '#ffffff' : 'none',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              boxShadow: activeLang === 'en' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            }}
          >
            English (LanguageTool)
          </button>
          <button
            onClick={() => handleSwitchLanguage('hi')}
            style={{
              padding: '6px 16px',
              borderRadius: 6,
              border: 'none',
              background: activeLang === 'hi' ? '#ffffff' : 'none',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              boxShadow: activeLang === 'hi' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            }}
          >
            हिंदी (Devanagari / Hunspell)
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      {report && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#6b7280' }}>Total Issues</span>
            <div style={{ fontSize: 22, fontWeight: 700, color: report.totalIssues > 0 ? '#ef4444' : '#059669', marginTop: 4 }}>
              {report.totalIssues}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#ef4444' }}>Spelling Errors</span>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#ef4444', marginTop: 4 }}>
              {report.issues.filter(i => i.type === 'spelling').length}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#d97706' }}>Grammar / Agreement</span>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#d97706', marginTop: 4 }}>
              {report.issues.filter(i => i.type === 'grammar' || i.type === 'agreement').length}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#2563eb' }}>Execution Time</span>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>
              {isLoading ? 'Checking...' : `${report.executionTimeMs} ms`}
            </div>
          </div>
        </div>
      )}

      {/* Toast alert */}
      {successToast && (
        <div style={{ background: '#ecfdf5', color: '#065f46', padding: 12, borderRadius: 6, marginBottom: 18, fontSize: 14 }}>
          {successToast}
        </div>
      )}

      {/* Main Grid: Editor on Left, Issue Inspector on Right */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 20 }}>
        {/* Editor Box */}
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 600, fontSize: 14, color: '#374151' }}>Live Editor</span>
            <span style={{ fontSize: 12, color: '#6b7280' }}>
              Red underline = Spelling, Amber/Blue = Grammar & Agreement
            </span>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            style={{
              width: '100%',
              padding: 14,
              fontSize: 15,
              lineHeight: 1.7,
              borderRadius: 6,
              border: '1px solid #d1d5db',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
              marginBottom: 16,
            }}
          />

          {/* Issue Popover Card when clicked */}
          {selectedIssue && (
            <div style={{ background: '#fafafa', border: '1px solid #bfdbfe', borderRadius: 6, padding: 14, marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, fontSize: 13, color: '#1e40af' }}>
                  {selectedIssue.shortMessage || selectedIssue.ruleId}
                </span>
                <span
                  style={{
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    background: selectedIssue.type === 'spelling' ? '#fee2e2' : '#fef3c7',
                    color: selectedIssue.type === 'spelling' ? '#991b1b' : '#92400e',
                  }}
                >
                  {selectedIssue.type.toUpperCase()}
                </span>
              </div>
              <p style={{ margin: '0 0 10px 0', fontSize: 13, color: '#374151' }}>
                {selectedIssue.message}
              </p>

              {/* Replacements */}
              {selectedIssue.replacements.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <span style={{ fontSize: 12, color: '#6b7280', display: 'block', marginBottom: 6 }}>
                    Suggested Replacements:
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {selectedIssue.replacements.map((repl, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleApplyReplacement(selectedIssue, repl)}
                        style={{
                          padding: '6px 12px',
                          background: '#047857',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 4,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {repl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => handleIgnoreWord(text.slice(selectedIssue.offset, selectedIssue.offset + selectedIssue.length))}
                style={{
                  padding: '4px 10px',
                  background: '#f3f4f6',
                  border: '1px solid #d1d5db',
                  borderRadius: 4,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                Ignore in this document
              </button>
            </div>
          )}
        </div>

        {/* Issue List Inspector */}
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
          <h3 style={{ margin: '0 0 14px 0', fontSize: 16, color: '#111827' }}>
            Detected Issues ({report?.issues.length || 0})
          </h3>

          {report?.issues.length === 0 ? (
            <p style={{ margin: 0, color: '#059669', fontSize: 14, fontWeight: 500 }}>
              ✓ Clean manuscript: No spelling, grammar, or agreement issues detected.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 450, overflowY: 'auto' }}>
              {report?.issues.map((issue) => (
                <div
                  key={issue.id}
                  onClick={() => setSelectedIssue(issue)}
                  style={{
                    padding: 12,
                    borderRadius: 6,
                    border: '1px solid #e5e7eb',
                    background: selectedIssue?.id === issue.id ? '#eff6ff' : '#fafafa',
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: '#111827' }}>
                      {issue.shortMessage || issue.ruleId}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        color: issue.type === 'spelling' ? '#dc2626' : '#d97706',
                        fontWeight: 700,
                      }}
                    >
                      {issue.type.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ color: '#4b5563', fontSize: 12, lineHeight: 1.4 }}>
                    {issue.message}
                  </div>
                  {issue.replacements.length > 0 && (
                    <div style={{ marginTop: 6, fontSize: 12, color: '#047857', fontWeight: 600 }}>
                      ➔ {issue.replacements[0]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
