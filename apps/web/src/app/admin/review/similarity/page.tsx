'use client';

import React, { useState } from 'react';
import type { SimilarityReport } from '@waims/types';

export default function SimilarityReportPage() {
  const [title, setTitle] = useState('Comparative Constitutional Governance in South Asia');
  const [text, setText] = useState(`Constitutionalism in post-colonial South Asia has evolved through distinct phases of emergency regimes and judicial activism. The fundamental rights doctrine operates as a shield against legislative overreach, particularly when evaluating preventive detention jurisprudence [1].

In Indian constitutional law, the basic structure doctrine limits parliamentary power under Article 368. As recognized in seminal decisions, democracy and judicial independence form the inviolable core of the constitutional framework (Sharma et al., 2021).`);
  const [isLoading, setIsLoading] = useState(false);
  const [report, setReport] = useState<SimilarityReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRunCheck = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/similarity/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: `doc_${Date.now()}`,
          title,
          text,
        }),
      });

      const data = await res.json();
      if (res.ok && data.report) {
        setReport(data.report);
      } else {
        setError(data.error || 'Failed to complete similarity analysis');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsLoading(false);
    }
  };

  const getSeverityColor = (sev: string) => {
    switch (sev) {
      case 'clean':
        return '#10b981';
      case 'low':
        return '#f59e0b';
      case 'moderate':
        return '#f97316';
      case 'high':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: '40px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px 0' }}>Manuscript Similarity & Plagiarism Audit</h1>
        <p style={{ color: '#6b7280', fontSize: 14, margin: 0 }}>
          Winnowing n-gram text fingerprinting and BGE-M3 semantic paraphrase detection with scholarly citation masking.
        </p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24 }}>
        {/* Left Column: Manuscript Input & Highlighted Text */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 24 }}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Manuscript Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chapter / Manuscript Content</label>
            <textarea
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14, lineHeight: 1.5 }}
            />
          </div>

          <button
            type="button"
            onClick={handleRunCheck}
            disabled={isLoading || !text.trim()}
            style={{
              padding: '10px 20px',
              background: '#111827',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 600,
              cursor: isLoading ? 'wait' : 'pointer',
            }}
          >
            {isLoading ? 'Scanning Corpus...' : 'Run Similarity Check'}
          </button>

          {error && <div style={{ color: '#dc2626', marginTop: 12, fontSize: 13 }}>{error}</div>}

          {/* Highlighted Passages View */}
          {report && (
            <div style={{ marginTop: 32, borderTop: '1px solid #e5e7eb', paddingTop: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Matched Passage Breakdown</h3>
              {report.matchedPassages.length === 0 ? (
                <div style={{ color: '#10b981', fontSize: 14 }}>✓ No significant duplicate or paraphrased passages detected.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {report.matchedPassages.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: 12,
                        background: p.matchType === 'exact' ? '#fef2f2' : '#fffbeb',
                        borderLeft: `4px solid ${p.matchType === 'exact' ? '#ef4444' : '#f59e0b'}`,
                        borderRadius: 4,
                      }}
                    >
                      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>
                        Match #{idx + 1} ({p.matchType.toUpperCase()}) — Source: <strong>{p.sourceTitle}</strong>
                      </div>
                      <div style={{ fontSize: 13, fontStyle: 'italic', color: '#1f2937' }}>"{p.matchedText}"</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Score & Summary Card */}
        <div>
          {report ? (
            <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: 24 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Similarity Score</h3>

              <div style={{ textAlign: 'center', margin: '20px 0' }}>
                <div style={{ fontSize: 44, fontWeight: 900, color: getSeverityColor(report.severity) }}>
                  {report.overallSimilarityPct}%
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '2px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#fff',
                    background: getSeverityColor(report.severity),
                    marginTop: 6,
                  }}
                >
                  {report.severity}
                </div>
              </div>

              <div style={{ fontSize: 13, color: '#4b5563', lineHeight: 1.5, marginBottom: 20 }}>
                {report.summary}
              </div>

              <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 16, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Total Words:</span>
                  <strong>{report.totalWords}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Matched Words:</span>
                  <strong>{report.matchedWords}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Indexed Corpus Size:</span>
                  <strong>{report.engine.corpusSizeChecked} documents</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Algorithm:</span>
                  <strong>Winnowing + {report.engine.embeddingModel}</strong>
                </div>
              </div>

              {/* Matched Sources */}
              {report.sources.length > 0 && (
                <div style={{ marginTop: 24, borderTop: '1px solid #e5e7eb', paddingTop: 16 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 12px 0' }}>Matched Sources</h4>
                  {report.sources.map((s, idx) => (
                    <div key={idx} style={{ marginBottom: 10, fontSize: 13 }}>
                      <div style={{ fontWeight: 600 }}>{s.title}</div>
                      <div style={{ color: '#6b7280', fontSize: 11 }}>
                        {s.matchPercentage}% overlap ({s.passagesCount} passages)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ background: '#f9fafb', border: '1px dashed #d1d5db', borderRadius: 10, padding: 32, textAlign: 'center', color: '#6b7280', fontSize: 14 }}>
              Click <strong>"Run Similarity Check"</strong> to inspect this manuscript against the WAIMS catalog and view the similarity score.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
