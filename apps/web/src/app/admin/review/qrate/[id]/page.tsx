'use client';

import React, { useState, useEffect } from 'react';
import {
  type QrateCardData,
  type DimensionScore,
  type QrateGradeBand,
} from '@waims/types';
import {
  Award,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Scale,
  Sparkles,
  Globe2,
  Lock,
  ArrowRight,
  Send,
} from 'lucide-react';

export default function QrateAssessorReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [bookId, setBookId] = useState<string>('');
  const [card, setCard] = useState<QrateCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Assessor override states: dimensionKey -> { score, isNa, notes }
  const [overrides, setOverrides] = useState<
    Record<string, { score: number; isNa: boolean; notes: string }>
  >({});

  // Appeal modal state
  const [showAppeal, setShowAppeal] = useState(false);
  const [appealJustification, setAppealJustification] = useState('');
  const [appealSubmitting, setAppealSubmitting] = useState(false);

  useEffect(() => {
    params.then((p) => {
      setBookId(p.id);
      fetchCard(p.id);
    });
  }, [params]);

  const fetchCard = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/qrate/assessments/${id}`);
      const data = await res.json();
      if (data.success && data.card) {
        setCard(data.card);
        const initialOverrides: Record<string, { score: number; isNa: boolean; notes: string }> = {};
        for (const dim of data.card.dimensions) {
          initialOverrides[dim.dimension] = {
            score: dim.score,
            isNa: dim.isNa,
            notes: dim.assessorNotes || '',
          };
        }
        setOverrides(initialOverrides);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleScoreChange = (dimKey: string, score: number) => {
    setOverrides((prev) => ({
      ...prev,
      [dimKey]: { ...prev[dimKey], score },
    }));
  };

  const handleNaToggle = (dimKey: string, isNa: boolean) => {
    setOverrides((prev) => ({
      ...prev,
      [dimKey]: { ...prev[dimKey], isNa },
    }));
  };

  const handleNotesChange = (dimKey: string, notes: string) => {
    setOverrides((prev) => ({
      ...prev,
      [dimKey]: { ...prev[dimKey], notes },
    }));
  };

  const handleConfirmAssessment = async () => {
    if (!card) return;
    setSaving(true);
    setMessage(null);

    try {
      const payload = {
        assessorId: 'assessor-editorial-board',
        assessorName: 'Dr. Katherine Bell, Senior Editor',
        dimensionOverrides: Object.entries(overrides).map(([dim, val]) => ({
          dimension: dim,
          overrideScore: val.score,
          isNa: val.isNa,
          notes: val.notes,
        })),
      };

      const res = await fetch(`/api/qrate/assessments/${card.assessmentId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Confirmation failed');
      }

      setCard(data.card);
      setMessage({ text: 'Assessment successfully confirmed and signed off!', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAppealSubmit = async () => {
    if (!card) return;
    setAppealSubmitting(true);
    try {
      const res = await fetch('/api/qrate/appeal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessmentId: card.assessmentId,
          bookId: card.bookId,
          authorId: 'author-user-id',
          disputedDimensions: ['innovation'],
          appealJustification,
          counterEvidence: ['Peer reviewed methodology paper cited in bibliography.'],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: 'Formal appeal lodged. Editorial review board notified.', type: 'success' });
        setShowAppeal(false);
        fetchCard(bookId);
      } else {
        setMessage({ text: data.error || 'Appeal submission failed', type: 'error' });
      }
    } catch (e: any) {
      setMessage({ text: e.message, type: 'error' });
    } finally {
      setAppealSubmitting(false);
    }
  };

  const getGradeBadgeColor = (grade: QrateGradeBand) => {
    switch (grade) {
      case 'A+++':
        return 'from-amber-400 to-yellow-600 text-amber-950 border-amber-300';
      case 'A++':
      case 'A+':
        return 'from-emerald-400 to-teal-600 text-emerald-950 border-emerald-300';
      case 'A':
        return 'from-blue-400 to-indigo-600 text-blue-950 border-blue-300';
      case 'B+++':
      case 'B++':
      case 'B':
        return 'from-slate-300 to-slate-400 text-slate-900 border-slate-200';
      default:
        return 'from-rose-500 to-red-700 text-rose-50 border-rose-400';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-teal-400">
          <Sparkles className="w-5 h-5 animate-spin" />
          <span>Loading double-blind Qrate assessment...</span>
        </div>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-6 flex flex-col items-center justify-center">
        <AlertCircle className="w-10 h-10 text-rose-400 mb-3" />
        <h2 className="text-lg font-bold">Assessment Not Found</h2>
        <p className="text-sm text-slate-400 mt-1">Unable to locate Qrate assessment for {bookId}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      {/* Top Breadcrumb & Status */}
      <div className="max-w-7xl mx-auto mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-teal-400 font-mono text-xs tracking-wider uppercase">
            <Scale className="w-4 h-4" />
            <span>P2-T15 · Qrate Assessment Engine</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 mt-1">{card.bookTitle}</h1>
          <p className="text-sm text-slate-400">
            Double-blind AI evaluation with human editorial assessor verification and immutable grade lock.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>Qrate Cannot Be Bought (Decoupled)</span>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              card.status === 'confirmed'
                ? 'bg-emerald-900/60 border border-emerald-500/50 text-emerald-200'
                : card.status === 'appealed'
                ? 'bg-amber-900/60 border border-amber-500/50 text-amber-200'
                : 'bg-teal-900/60 border border-teal-500/50 text-teal-200'
            }`}
          >
            {card.status.replace('_', ' ')}
          </span>
        </div>
      </div>

      {message && (
        <div
          className={`max-w-7xl mx-auto mb-6 p-4 rounded-xl border flex items-center gap-3 ${
            message.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
          )}
          <span className="text-sm">{message.text}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Assessor Checklist & Dimensions */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-teal-400" />
                Assessor Dimension Evaluation
              </h2>
              <span className="text-xs text-slate-400">8 Dimensions · Anchored Rubric</span>
            </div>

            <div className="space-y-6">
              {card.dimensions.map((dim: DimensionScore) => {
                const currentOverride = overrides[dim.dimension] || {
                  score: dim.score,
                  isNa: dim.isNa,
                  notes: '',
                };
                const isCredibility = dim.dimension === 'contributor_credibility';
                const isLens = ['un_sdg_alignment', 'green_environment', 'energy_lens'].includes(dim.dimension);

                return (
                  <div
                    key={dim.dimension}
                    className={`p-4 rounded-xl border transition ${
                      currentOverride.isNa
                        ? 'bg-slate-950/60 border-slate-800 opacity-60'
                        : 'bg-slate-800/40 border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-100 capitalize">
                            {dim.dimension.replace(/_/g, ' ')}
                          </span>
                          {isLens && (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 border border-slate-700 text-slate-300">
                              Lens
                            </span>
                          )}
                          {isCredibility && (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-purple-950/80 border border-purple-500/40 text-purple-300">
                              Isolated Metric
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Effective Weight: {dim.effectiveWeight}% {!isCredibility && '(Re-normalized)'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {isLens && (
                          <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={currentOverride.isNa}
                              onChange={(e) => handleNaToggle(dim.dimension, e.target.checked)}
                              className="rounded border-slate-700 bg-slate-900 text-teal-500 focus:ring-0"
                            />
                            <span>Mark N/A</span>
                          </label>
                        )}
                        <div className="text-right">
                          <span className="text-lg font-bold font-mono text-teal-300">
                            {currentOverride.isNa ? 'N/A' : currentOverride.score}
                          </span>
                          <span className="text-[10px] text-slate-400 block">/ 100</span>
                        </div>
                      </div>
                    </div>

                    {!currentOverride.isNa && (
                      <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-3">
                        {/* Score Slider */}
                        <div>
                          <div className="flex justify-between text-xs text-slate-400 mb-1">
                            <span>Adjust Assessor Score:</span>
                            <span className="font-mono text-slate-200">{currentOverride.score}</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={currentOverride.score}
                            onChange={(e) => handleScoreChange(dim.dimension, parseInt(e.target.value, 10))}
                            className="w-full accent-teal-500"
                          />
                        </div>

                        {/* Evidence Quotes */}
                        {dim.evidenceQuotes.length > 0 && (
                          <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 text-xs italic text-slate-300">
                            <span className="text-[10px] not-italic text-teal-400 uppercase font-mono block mb-1">
                              Anchored Evidence Quote:
                            </span>
                            "{dim.evidenceQuotes[0]}"
                          </div>
                        )}

                        {/* Assessor Justification Notes */}
                        <div>
                          <textarea
                            placeholder="Assessor notes (required if adjusting by > 5 points)..."
                            value={currentOverride.notes}
                            onChange={(e) => handleNotesChange(dim.dimension, e.target.value)}
                            rows={2}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Action Bar */}
            <div className="mt-6 pt-5 border-t border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowAppeal(true)}
                className="text-xs text-slate-400 hover:text-slate-200 underline flex items-center gap-1"
              >
                <span>Lodge Formal Author Appeal</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmAssessment}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-teal-900/30 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'Confirming...' : 'Confirm & Sign Off Qrate'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Public Qrate Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
            {/* Header Badge */}
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-5">
              <div className="flex items-center gap-2 text-teal-400">
                <Award className="w-6 h-6 text-teal-400" />
                <span className="font-bold text-sm tracking-wider uppercase font-mono">Official WAIMS Qrate Card</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Ver. 1.0</span>
            </div>

            {/* Grade Band Hero */}
            <div className="flex items-center justify-between bg-slate-800/50 border border-slate-700/60 rounded-xl p-5 mb-5">
              <div>
                <span className="text-xs text-slate-400 uppercase tracking-wider block font-mono">Overall Grade</span>
                <h3 className="text-3xl font-extrabold text-slate-100 tracking-tight mt-0.5">
                  {card.overallScore}{' '}
                  <span className="text-sm font-normal text-slate-400">/ 100</span>
                </h3>
              </div>

              <div
                className={`px-5 py-2.5 rounded-xl border font-black text-2xl tracking-wider shadow-lg bg-gradient-to-r ${getGradeBadgeColor(
                  card.gradeBand
                )}`}
              >
                {card.gradeBand}
              </div>
            </div>

            {/* Quality vs Credibility Split */}
            <div className="grid grid-cols-2 gap-3 mb-5 text-xs font-mono">
              <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-lg">
                <span className="text-slate-400 block">Manuscript Quality:</span>
                <span className="text-base font-bold text-teal-300 mt-1 block">{card.qualityScore}</span>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-lg">
                <span className="text-slate-400 block">Scholar Credibility:</span>
                <span className="text-base font-bold text-purple-300 mt-1 block">{card.credibilityScore}</span>
              </div>
            </div>

            {/* UN SDG Alignments */}
            {card.unSdgAlignments.length > 0 && (
              <div className="mb-5 bg-slate-950/40 border border-slate-800/80 rounded-xl p-4">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-2.5">
                  <Globe2 className="w-4 h-4 text-emerald-400" />
                  UN Sustainable Development Goals
                </span>
                <div className="flex flex-wrap gap-2">
                  {card.unSdgAlignments.map((sdg) => (
                    <div
                      key={sdg.goalNumber}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-medium"
                      title={sdg.description}
                    >
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-slate-950 font-bold text-[10px] flex items-center justify-center">
                        {sdg.goalNumber}
                      </span>
                      <span>{sdg.goalName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Summary & Highlights */}
            <div className="space-y-4 text-xs">
              <div className="bg-slate-950/60 border border-slate-800/60 p-3.5 rounded-lg text-slate-300 leading-relaxed">
                {card.summaryStatement}
              </div>

              <div>
                <span className="text-teal-400 font-semibold uppercase text-[10px] tracking-wider block mb-1">
                  Key Strengths
                </span>
                <ul className="space-y-1 text-slate-300">
                  {card.keyStrengths.map((str, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 mt-0.5 flex-shrink-0" />
                      <span>{str}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <span className="text-amber-400 font-semibold uppercase text-[10px] tracking-wider block mb-1">
                  Editorial Suggestions
                </span>
                <ul className="space-y-1 text-slate-300">
                  {card.actionableSuggestions.map((sug, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
                      <span>{sug}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Assessor Sign-off Details */}
            {card.confirmedAt && (
              <div className="mt-5 pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Verified by {card.assessorName}</span>
                <span className="font-mono">{new Date(card.confirmedAt).toLocaleDateString()}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Appeal Modal */}
      {showAppeal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2 mb-2">
              <Scale className="w-5 h-5 text-teal-400" />
              Lodge Formal Qrate Appeal
            </h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              WAIMS guarantees that Qrate cannot be bought or modified by subscription status. Appeals are
              reviewed by an independent academic board based exclusively on cited evidence.
            </p>

            <div className="space-y-3 mb-5">
              <label className="text-xs font-semibold text-slate-300 block">
                Detailed Counter-Justification (min 50 characters):
              </label>
              <textarea
                rows={4}
                value={appealJustification}
                onChange={(e) => setAppealJustification(e.target.value)}
                placeholder="Cite specific manuscript sections, empirical equations, or external peer-reviewed literature that warrant a score reconsideration..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-teal-500"
              />
              <span className="text-[11px] text-slate-500 block text-right font-mono">
                {appealJustification.length} / 50 min chars
              </span>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAppeal(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={appealJustification.length < 50 || appealSubmitting}
                onClick={handleAppealSubmit}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{appealSubmitting ? 'Lodging...' : 'Submit Formal Appeal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
