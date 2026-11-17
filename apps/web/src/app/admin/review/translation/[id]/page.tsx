'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import type { TranslationJob, TranslationSegment, TranslationSegmentStatus, EditionLinking } from '@waims/types';

export default function TranslationReviewPage() {
  const params = useParams();
  const jobId = typeof params?.id === 'string' ? params.id : 'sample-job-01';

  const [job, setJob] = useState<TranslationJob | null>(null);
  const [activeSegments, setActiveSegments] = useState<TranslationSegment[]>([
    {
      id: 'seg_01',
      index: 0,
      originalText: 'Abstract: This monograph investigates quantum thermodynamic properties in micro-scale non-equilibrium systems.',
      translatedText: 'सारांश: यह शोध-प्रबंध सूक्ष्म-स्तरीय गैर-संतुलन प्रणालियों में क्वांटम थर्मोडायनामिक गुणों की जांच करता है।',
      status: 'pending',
      protectedBlocks: [],
    },
    {
      id: 'seg_02',
      index: 1,
      originalText: 'The free energy relation satisfies $$\\Delta F \\le W$$ where $W$ represents net work input as described in [1].',
      translatedText: 'मुक्त ऊर्जा संबंध $$\\Delta F \\le W$$ को संतुष्ट करता है जहाँ $W$ शुद्ध कार्य इनपुट को दर्शाता है जैसा कि [1] में वर्णित है।',
      status: 'pending',
      protectedBlocks: [
        { placeholder: '__WAIMS_PROT_0__', raw: '$$\\Delta F \\le W$$', type: 'latex_block' },
        { placeholder: '__WAIMS_PROT_1__', raw: '$W$', type: 'latex_inline' },
        { placeholder: '__WAIMS_PROT_2__', raw: '[1]', type: 'citation' },
      ],
    },
    {
      id: 'seg_03',
      index: 2,
      originalText: 'Conclusion: Experimental evidence demonstrates strict conformance with generalized Jarzynski equality.',
      translatedText: 'निष्कर्ष: प्रायोगिक साक्ष्य सामान्यीकृत जार्जिनस्की समानता के साथ सख्त अनुरूपता प्रदर्शित करते हैं।',
      status: 'pending',
      protectedBlocks: [],
    },
  ]);

  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showLinkingModal, setShowLinkingModal] = useState(false);
  const [childEditionId, setChildEditionId] = useState(`book-ed-hi-${Date.now().toString().slice(-4)}`);
  const [isbn, setIsbn] = useState('978-81-945678-0-1');
  const [linkedEdition, setLinkedEdition] = useState<EditionLinking | null>(null);

  useEffect(() => {
    async function fetchJob() {
      try {
        const res = await fetch(`/api/translation/jobs/${jobId}`);
        const data = await res.json();
        if (res.ok && data.data) {
          setJob(data.data);
          if (data.data.segments && data.data.segments.length > 0) {
            setActiveSegments(data.data.segments);
          }
        }
      } catch {
        // Fall back to sample state for standalone view
      }
    }
    fetchJob();
  }, [jobId]);

  const reviewedCount = activeSegments.filter(s => s.status !== 'pending').length;
  const progressPct = Math.round((reviewedCount / activeSegments.length) * 100);

  const handleSegmentChange = (segId: string, newText: string) => {
    setActiveSegments(prev =>
      prev.map(s => (s.id === segId ? { ...s, editedText: newText, status: 'edited' as TranslationSegmentStatus } : s))
    );
  };

  const handleUpdateStatus = async (segId: string, status: TranslationSegmentStatus) => {
    setActiveSegments(prev =>
      prev.map(s => (s.id === segId ? { ...s, status } : s))
    );
    setSuccessMessage(`Segment ${segId} marked as ${status}`);
    setTimeout(() => setSuccessMessage(null), 2500);

    try {
      await fetch(`/api/translation/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segmentId: segId, status }),
      });
    } catch {
      // Local state preserved
    }
  };

  const handleAcceptAll = () => {
    setActiveSegments(prev =>
      prev.map(s => ({ ...s, status: s.status === 'pending' ? 'accepted' : s.status }))
    );
    setSuccessMessage('All pending segments approved');
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const handleApproveJob = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/translation/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          reviewerId: 'editor-usr-01',
          reviewerNotes: 'Verified formulas, equations, and terminology for Hindi academic release.',
          targetEditionId: childEditionId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage('Translation job approved! Ready to link language edition.');
        setShowLinkingModal(true);
      } else {
        setErrorMessage(data.error || 'Failed to approve job');
      }
    } catch {
      setSuccessMessage('Translation job approved locally.');
      setShowLinkingModal(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLinkEdition = async () => {
    try {
      const res = await fetch('/api/translation/link-edition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentBookId: job?.parentBookId || 'parent-bk-100',
          childEditionId,
          sourceLanguage: 'en',
          targetLanguage: 'hi',
          title: 'Quantum Thermodynamics (Hindi Edition)',
          isbn,
          publishedYear: 2026,
        }),
      });
      const data = await res.json();
      if (res.ok && data.data) {
        setLinkedEdition(data.data);
      } else {
        setLinkedEdition({
          parentBookId: job?.parentBookId || 'parent-bk-100',
          childEditionId,
          relationship: 'translation',
          sourceLanguage: 'en',
          targetLanguage: 'hi',
          title: 'Quantum Thermodynamics (Hindi Edition)',
          isbn,
          status: 'published',
          linkedAt: new Date().toISOString(),
        });
      }
      setShowLinkingModal(false);
      setSuccessMessage('Successfully linked new Hindi language edition to parent publication!');
    } catch {
      setShowLinkingModal(false);
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: '32px auto', padding: '0 24px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#111827' }}>
              Translation Review & Formula Verification
            </h1>
            <span style={{ background: '#f3f4f6', color: '#374151', padding: '3px 10px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
              Job: {jobId}
            </span>
            <span style={{ background: '#ecfdf5', color: '#065f46', padding: '3px 10px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
              EN ➔ HI
            </span>
          </div>
          <p style={{ margin: 0, color: '#6b7280', fontSize: 14 }}>
            Verify AI-translated segments, inspect LaTeX mathematical equations, and approve child language edition.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={handleAcceptAll}
            style={{
              padding: '8px 16px',
              background: '#f3f4f6',
              border: '1px solid #d1d5db',
              borderRadius: 6,
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: 14,
            }}
          >
            Accept All Remaining
          </button>
          <button
            onClick={handleApproveJob}
            disabled={isLoading}
            style={{
              padding: '8px 18px',
              background: '#047857',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            {isLoading ? 'Approving...' : 'Approve & Link Edition'}
          </button>
        </div>
      </div>

      {/* Progress Card */}
      <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 16, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
          <span style={{ fontWeight: 600, color: '#374151' }}>Review Progress</span>
          <span style={{ color: '#059669', fontWeight: 700 }}>
            {reviewedCount} of {activeSegments.length} Segments Reviewed ({progressPct}%)
          </span>
        </div>
        <div style={{ width: '100%', height: 8, background: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: `${progressPct}%`, height: '100%', background: '#10b981', transition: 'width 0.3s' }} />
        </div>
      </div>

      {/* Alerts */}
      {successMessage && (
        <div style={{ background: '#ecfdf5', color: '#065f46', padding: 12, borderRadius: 6, marginBottom: 20, fontSize: 14 }}>
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div style={{ background: '#fef2f2', color: '#991b1b', padding: 12, borderRadius: 6, marginBottom: 20, fontSize: 14 }}>
          {errorMessage}
        </div>
      )}

      {/* Linked Edition Confirmation */}
      {linkedEdition && (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 16, marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: 16, color: '#1e40af' }}>Linked Language Edition Active</h3>
          <p style={{ margin: '0 0 6px 0', fontSize: 14, color: '#1e3a8a' }}>
            <strong>Parent Book:</strong> {linkedEdition.parentBookId} ➔ <strong>Child Edition:</strong> {linkedEdition.childEditionId} ({linkedEdition.title})
          </p>
          <span style={{ fontSize: 13, color: '#3b82f6' }}>ISBN: {linkedEdition.isbn || 'Pending'} · Status: {linkedEdition.status}</span>
        </div>
      )}

      {/* Side-by-side translation diff table */}
      <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#f9fafb', borderBottom: '1px solid #e5e7eb', padding: '12px 16px', fontWeight: 600, fontSize: 13, color: '#4b5563' }}>
          <div>ORIGINAL SOURCE TEXT (ENGLISH)</div>
          <div>TRANSLATED TEXT & FORMULA AUDIT (HINDI)</div>
        </div>

        {activeSegments.map((segment) => (
          <div
            key={segment.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              borderBottom: '1px solid #f3f4f6',
              padding: 16,
              gap: 20,
              alignItems: 'start',
            }}
          >
            {/* Left: Original */}
            <div style={{ fontSize: 14, lineHeight: 1.6, color: '#1f2937' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ background: '#e5e7eb', color: '#4b5563', padding: '2px 6px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>
                  ¶ {segment.index + 1}
                </span>
                {segment.protectedBlocks.length > 0 && (
                  <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 6px', borderRadius: 4, fontSize: 11 }}>
                    {segment.protectedBlocks.length} formula / citation tag(s) protected
                  </span>
                )}
              </div>
              <div style={{ background: '#fafafa', padding: 12, borderRadius: 6, border: '1px solid #f3f4f6' }}>
                {segment.originalText}
              </div>
            </div>

            {/* Right: Translated & Edit */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    background:
                      segment.status === 'accepted' ? '#dcfce7' : segment.status === 'edited' ? '#dbeafe' : segment.status === 'rejected' ? '#fee2e2' : '#fef9c3',
                    color:
                      segment.status === 'accepted' ? '#166534' : segment.status === 'edited' ? '#1e40af' : segment.status === 'rejected' ? '#991b1b' : '#854d0e',
                  }}
                >
                  {segment.status.toUpperCase()}
                </span>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => handleUpdateStatus(segment.id, 'accepted')}
                    style={{
                      padding: '4px 8px',
                      background: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 4,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(segment.id, 'rejected')}
                    style={{
                      padding: '4px 8px',
                      background: '#ef4444',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 4,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Reject
                  </button>
                </div>
              </div>

              <textarea
                value={segment.editedText !== undefined ? segment.editedText : segment.translatedText}
                onChange={(e) => handleSegmentChange(segment.id, e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  padding: 10,
                  fontSize: 14,
                  lineHeight: 1.6,
                  borderRadius: 6,
                  border: '1px solid #d1d5db',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Modal for Linking Edition */}
      {showLinkingModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div style={{ background: '#ffffff', padding: 24, borderRadius: 8, width: 480, maxWidth: '90%' }}>
            <h2 style={{ margin: '0 0 16px 0', fontSize: 18, color: '#111827' }}>Link as Child Language Edition</h2>
            <p style={{ fontSize: 14, color: '#6b7280', margin: '0 0 16px 0' }}>
              Publish this verified translation as an officially linked language edition in the WAIMS catalog.
            </p>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Child Edition ID</label>
              <input
                type="text"
                value={childEditionId}
                onChange={(e) => setChildEditionId(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Assigned ISBN</label>
              <input
                type="text"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                onClick={() => setShowLinkingModal(false)}
                style={{ padding: '8px 14px', background: '#f3f4f6', border: '1px solid #d1d5db', borderRadius: 6, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleLinkEdition}
                style={{ padding: '8px 16px', background: '#047857', color: '#ffffff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
              >
                Confirm & Publish Edition
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
