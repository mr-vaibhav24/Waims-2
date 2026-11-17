'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import type {
  ProvenanceDocument,
  AIWritingAction,
  AIWritingTone,
  AIWritingSuggestion,
} from '@waims/types';

export default function AIWritingAssistantPage() {
  const params = useParams();
  const bookId = typeof params?.id === 'string' ? params.id : 'monograph-01';

  const [documentText, setDocumentText] = useState(
    'In this study, we explore thermodynamic phase transitions in micro-scale non-equilibrium systems. Traditional models fail when fluctuation theorems dominate.'
  );
  const [selectedText, setSelectedText] = useState(
    'Traditional models fail when fluctuation theorems dominate.'
  );
  const [action, setAction] = useState<AIWritingAction>('improve');
  const [tone, setTone] = useState<AIWritingTone>('academic');
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AIWritingSuggestion[]>([]);
  const [provenanceDoc, setProvenanceDoc] = useState<ProvenanceDocument | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedDisclosure, setCopiedDisclosure] = useState(false);

  // Initialize or fetch provenance state
  useEffect(() => {
    async function loadProvenance() {
      try {
        const res = await fetch(`/api/ai/writing/provenance?documentId=${bookId}`);
        const data = await res.json();
        if (res.ok && data.data) {
          setProvenanceDoc(data.data);
          setDocumentText(data.data.fullText);
        }
      } catch {
        // Fallback local baseline
      }
    }
    loadProvenance();
  }, [bookId]);

  const handleGenerateSuggestions = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setSuggestions([]);

    try {
      const res = await fetch('/api/ai/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: bookId,
          action,
          selectedText,
          tone,
          variantsCount: 3,
        }),
      });

      const data = await res.json();
      if (res.ok && data.data) {
        setSuggestions(data.data.suggestions);
        setSuccessMessage(`Generated ${data.data.suggestions.length} candidate variants using ${data.data.model}`);
      } else {
        setErrorMessage(data.error || 'Failed to generate suggestions');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplySuggestion = async (
    suggestion: AIWritingSuggestion,
    origin: 'ai_generated' | 'ai_edited_human'
  ) => {
    const startIdx = documentText.indexOf(selectedText);
    const endIdx = startIdx !== -1 ? startIdx + selectedText.length : documentText.length;

    try {
      const res = await fetch('/api/ai/writing/provenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: bookId,
          startOffset: startIdx !== -1 ? startIdx : 0,
          endOffset: endIdx,
          replacementText: suggestion.text,
          origin,
          model: 'claude-3-5-sonnet',
        }),
      });

      const data = await res.json();
      if (res.ok && data.data) {
        setProvenanceDoc(data.data);
        setDocumentText(data.data.fullText);
        setSelectedText(suggestion.text);
        setSuggestions([]);
        setSuccessMessage(
          `Applied variant #${suggestion.variantIndex + 1} with provenance tracking: ${origin}`
        );
      }
    } catch {
      // Local fallback
      const updatedText =
        startIdx !== -1
          ? documentText.slice(0, startIdx) + suggestion.text + documentText.slice(endIdx)
          : `${documentText} ${suggestion.text}`;
      setDocumentText(updatedText);
      setSelectedText(suggestion.text);
      setSuggestions([]);
      setSuccessMessage('Applied suggestion locally.');
    }
  };

  const copyDisclosureToClipboard = () => {
    if (provenanceDoc?.metrics?.disclosureStatement) {
      navigator.clipboard.writeText(provenanceDoc.metrics.disclosureStatement);
      setCopiedDisclosure(true);
      setTimeout(() => setCopiedDisclosure(false), 3000);
    }
  };

  const aiPct = provenanceDoc?.metrics?.aiPercentage || 0;

  return (
    <div style={{ maxWidth: 1200, margin: '36px auto', padding: '0 24px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#111827' }}>
              AI Writing Assistant & Provenance Audit
            </h1>
            <span style={{ background: '#f3f4f6', color: '#374151', padding: '3px 10px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
              Manuscript: {bookId}
            </span>
          </div>
          <p style={{ margin: 0, color: '#6b7280', fontSize: 14 }}>
            Enhance academic text with multi-variant AI assistance while maintaining immutable character-level provenance tracking.
          </p>
        </div>

        {/* AI Percentage Gauge */}
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 18px', textAlign: 'right' }}>
          <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#6b7280', fontWeight: 600 }}>
            AI-Assisted Text
          </span>
          <div style={{ fontSize: 22, fontWeight: 800, color: aiPct > 30 ? '#d97706' : '#059669' }}>
            {aiPct}%
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      {provenanceDoc && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#6b7280' }}>Total Characters</span>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginTop: 4 }}>
              {provenanceDoc.metrics.totalChars}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#059669' }}>Human Authored</span>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#059669', marginTop: 4 }}>
              {provenanceDoc.metrics.humanChars}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#d97706' }}>AI Generated</span>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#d97706', marginTop: 4 }}>
              {provenanceDoc.metrics.aiChars}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14 }}>
            <span style={{ fontSize: 12, color: '#2563eb' }}>AI-Edited by Author</span>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>
              {provenanceDoc.metrics.aiEditedChars}
            </div>
          </div>
        </div>
      )}

      {/* Alerts */}
      {successMessage && (
        <div style={{ background: '#ecfdf5', color: '#065f46', padding: 12, borderRadius: 6, marginBottom: 18, fontSize: 14 }}>
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div style={{ background: '#fef2f2', color: '#991b1b', padding: 12, borderRadius: 6, marginBottom: 18, fontSize: 14 }}>
          {errorMessage}
        </div>
      )}

      {/* Main Workspace: Editor Left, Assistant Right */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20, marginBottom: 24 }}>
        {/* Editor Left */}
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontWeight: 600, fontSize: 14, color: '#374151' }}>Manuscript Editor</span>
            <span style={{ fontSize: 12, color: '#6b7280' }}>
              Provenance: Grey = Human, Amber = AI Generated, Blue = AI-Edited
            </span>
          </div>

          <textarea
            value={documentText}
            onChange={(e) => setDocumentText(e.target.value)}
            rows={10}
            style={{
              width: '100%',
              padding: 14,
              fontSize: 14,
              lineHeight: 1.6,
              borderRadius: 6,
              border: '1px solid #d1d5db',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
              marginBottom: 16,
            }}
          />

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Selected Text / Target Passage:
            </label>
            <textarea
              value={selectedText}
              onChange={(e) => setSelectedText(e.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: 10,
                fontSize: 13,
                lineHeight: 1.5,
                borderRadius: 6,
                border: '1px solid #93c5fd',
                background: '#eff6ff',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        {/* AI Assistant Right */}
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
          <h3 style={{ margin: '0 0 14px 0', fontSize: 16, color: '#111827' }}>AI Writing Assistant</h3>

          {/* Action selection */}
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: '#4b5563' }}>
              Action
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as AIWritingAction)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}
            >
              <option value="improve">Improve Academic Tone & Flow</option>
              <option value="rephrase">Rephrase & Paraphrase</option>
              <option value="shorten">Shorten & Condense</option>
              <option value="expand">Expand with Theoretical Context</option>
              <option value="fix_grammar">Fix Grammar & Syntax</option>
              <option value="raw_to_draft">Raw Notes ➔ Structured Academic Draft</option>
            </select>
          </div>

          {/* Tone selection */}
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: '#4b5563' }}>
              Academic Tone
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as AIWritingTone)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}
            >
              <option value="academic">Academic / Scholarly</option>
              <option value="concise">Concise & Direct</option>
              <option value="engaging">Engaging & Persuasive</option>
              <option value="critical">Critical & Rigorous</option>
            </select>
          </div>

          <button
            onClick={handleGenerateSuggestions}
            disabled={isLoading || !selectedText.trim()}
            style={{
              width: '100%',
              padding: '10px',
              background: '#047857',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              marginBottom: 20,
            }}
          >
            {isLoading ? 'Generating Variants...' : 'Generate 3 Candidate Variants'}
          </button>

          {/* Suggestions List */}
          {suggestions.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {suggestions.map((sug) => (
                <div
                  key={sug.id}
                  style={{
                    background: '#fafafa',
                    border: '1px solid #e5e7eb',
                    borderRadius: 6,
                    padding: 12,
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, color: '#111827' }}>
                      Variant #{sug.variantIndex + 1}
                    </span>
                    <span style={{ color: '#059669', fontSize: 11 }}>
                      {sug.wordCountDelta >= 0 ? `+${sug.wordCountDelta}` : sug.wordCountDelta} words
                    </span>
                  </div>
                  <p style={{ margin: '0 0 10px 0', lineHeight: 1.5, color: '#374151' }}>
                    {sug.text}
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => handleApplySuggestion(sug, 'ai_generated')}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        background: '#047857',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 4,
                        fontSize: 12,
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Accept (AI)
                    </button>
                    <button
                      onClick={() => handleApplySuggestion(sug, 'ai_edited_human')}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        background: '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 4,
                        fontSize: 12,
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Accept (Edited)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI Disclosure Statement Card */}
      {provenanceDoc && (
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 15, color: '#111827' }}>
              Formal AI Disclosure Statement (COPE / ICMJE Compliant)
            </h3>
            <button
              onClick={copyDisclosureToClipboard}
              style={{
                padding: '6px 12px',
                background: '#f3f4f6',
                border: '1px solid #d1d5db',
                borderRadius: 4,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {copiedDisclosure ? '✓ Copied' : 'Copy Disclosure Statement'}
            </button>
          </div>
          <div style={{ background: '#fafafa', border: '1px solid #f3f4f6', borderRadius: 6, padding: 14, fontSize: 13, color: '#4b5563', lineHeight: 1.6 }}>
            {provenanceDoc.metrics.disclosureStatement}
          </div>
        </div>
      )}
    </div>
  );
}
