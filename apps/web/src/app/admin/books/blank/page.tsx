'use client';

import React, { useState, useEffect } from 'react';
import type { BlankBook, AcademicStream } from '@waims/types';

export default function BlankBooksAdminPage() {
  const [books, setBooks] = useState<BlankBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStream, setSelectedStream] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [launchModalBook, setLaunchModalBook] = useState<BlankBook | null>(null);
  const [eventLaunchId, setEventLaunchId] = useState('');

  // Form state for creating a new book
  const [formData, setFormData] = useState({
    theme: '',
    title: '',
    subtitle: '',
    stream: 'engineering_technology' as AcademicStream,
    language: 'en' as const,
    capacityPages: 300,
    minQrateScore: 75,
    targetGeography: 'India & South Asia',
    priceInr: 4999,
    priceUsd: 99,
    scopeCoverage: '',
    promotes: '',
    includes: '',
    section1Title: 'Fundamental Principles',
    section1Pages: 150,
    section2Title: 'Applied Protocols',
    section2Pages: 150,
  });

  const fetchBooks = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/books/blank');
      const data = await res.json();
      if (data.success) {
        setBooks(data.books);
      }
    } catch {
      // Handled silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        theme: formData.theme,
        title: formData.title,
        subtitle: formData.subtitle || undefined,
        stream: formData.stream,
        language: formData.language,
        capacityPages: Number(formData.capacityPages),
        minQrateScore: Number(formData.minQrateScore),
        targetGeography: formData.targetGeography,
        priceInr: Number(formData.priceInr),
        priceUsd: Number(formData.priceUsd),
        introPage: {
          scopeCoverage: formData.scopeCoverage,
          promotes: formData.promotes,
          includes: formData.includes,
        },
        sections: [
          { id: 'sec-1', title: formData.section1Title, allocatedPages: Number(formData.section1Pages) },
          { id: 'sec-2', title: formData.section2Title, allocatedPages: Number(formData.section2Pages) },
        ],
      };

      const res = await fetch('/api/books/blank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowCreateModal(false);
        fetchBooks();
      }
    } catch {
      // Handled
    }
  };

  const handleLaunch = async () => {
    if (!launchModalBook) return;
    try {
      const res = await fetch(`/api/books/blank/${launchModalBook.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'launched',
          eventLaunchId: eventLaunchId || undefined,
        }),
      });
      if (res.ok) {
        setLaunchModalBook(null);
        fetchBooks();
      }
    } catch {
      // Handled
    }
  };

  const filteredBooks = books.filter((b) => {
    if (selectedStream !== 'all' && b.stream !== selectedStream) return false;
    if (selectedStatus !== 'all' && b.status !== selectedStatus) return false;
    return true;
  });

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem 1.5rem', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, margin: 0, color: '#111827' }}>
            Thematic Blank Books Management
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', color: '#4b5563', fontSize: '0.95rem' }}>
            Manage pre-launched thematic volumes, monitor chapter capacity, and orchestrate book launches.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            backgroundColor: '#0d9488',
            color: '#ffffff',
            padding: '0.625rem 1.25rem',
            borderRadius: '6px',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + Create Blank Book
        </button>
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#6b7280' }}>Stream:</span>
          {['all', 'engineering_technology', 'medical_health', 'pure_applied_sciences', 'humanities_social_sciences'].map(
            (stream) => (
              <button
                key={stream}
                onClick={() => setSelectedStream(stream)}
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.8rem',
                  borderRadius: '9999px',
                  border: selectedStream === stream ? '1px solid #0d9488' : '1px solid #e5e7eb',
                  backgroundColor: selectedStream === stream ? '#f0fdfa' : '#ffffff',
                  color: selectedStream === stream ? '#0d9488' : '#374151',
                  cursor: 'pointer',
                }}
              >
                {stream.replace('_', ' ').toUpperCase()}
              </button>
            )
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#6b7280' }}>Status:</span>
          {['all', 'open', 'full', 'launched'].map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStatus(st)}
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                borderRadius: '9999px',
                border: selectedStatus === st ? '1px solid #111827' : '1px solid #e5e7eb',
                backgroundColor: selectedStatus === st ? '#111827' : '#ffffff',
                color: selectedStatus === st ? '#ffffff' : '#374151',
                cursor: 'pointer',
              }}
            >
              {st.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Book Grid */}
      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Loading blank books...</div>
      ) : filteredBooks.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280', border: '1px dashed #e5e7eb', borderRadius: 8 }}>
          No thematic blank books found matching filters.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.5rem' }}>
          {filteredBooks.map((book) => {
            const isFull = book.status === 'full';
            const isLaunched = book.status === 'launched';
            const progressColor = book.percentFull >= 100 ? '#6366f1' : book.percentFull >= 70 ? '#f59e0b' : '#10b981';

            return (
              <div
                key={book.id}
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        backgroundColor: '#f3f4f6',
                        color: '#4b5563',
                        textTransform: 'uppercase',
                      }}
                    >
                      {book.stream.replace('_', ' ')}
                    </span>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '9999px',
                        backgroundColor: isLaunched ? '#dbeafe' : isFull ? '#fef3c7' : '#d1fae5',
                        color: isLaunched ? '#1e40af' : isFull ? '#92400e' : '#065f46',
                        textTransform: 'uppercase',
                      }}
                    >
                      {book.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: '0 0 0.4rem 0', color: '#111827', lineHeight: 1.35 }}>
                    {book.title}
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: '0 0 1rem 0' }}>{book.theme}</p>

                  {/* Capacity Bar */}
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#4b5563' }}>Capacity: {book.usedPages} / {book.capacityPages} pages</span>
                      <span style={{ fontWeight: 600, color: progressColor }}>{book.percentFull}%</span>
                    </div>
                    <div style={{ height: '8px', backgroundColor: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.min(100, book.percentFull)}%`,
                          backgroundColor: progressColor,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '0.2rem', textAlign: 'right' }}>
                      {book.remainingPages} pages remaining
                    </div>
                  </div>

                  {/* Badges & Metrics */}
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', padding: '0.2rem 0.4rem', borderRadius: 4, color: '#374151' }}>
                      Min Qrate: <strong>{book.minQrateScore}</strong>
                    </span>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', padding: '0.2rem 0.4rem', borderRadius: 4, color: '#374151' }}>
                      Acceptance: <strong>{book.acceptanceRatePercent}%</strong>
                    </span>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', padding: '0.2rem 0.4rem', borderRadius: 4, color: '#374151' }}>
                      Price: <strong>₹{book.priceInr.toLocaleString()}</strong> (${book.priceUsd})
                    </span>
                  </div>

                  {/* Section Allocations */}
                  <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: '0.75rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', marginBottom: '0.4rem' }}>
                      SECTIONS ({book.sections.length})
                    </div>
                    {book.sections.map((sec) => (
                      <div key={sec.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#4b5563', marginBottom: '0.2rem' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                          {sec.title}
                        </span>
                        <span>{sec.usedPages} / {sec.allocatedPages}p</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card Actions */}
                <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: '1rem', marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  {book.status === 'full' && (
                    <button
                      onClick={() => setLaunchModalBook(book)}
                      style={{
                        padding: '0.4rem 0.8rem',
                        fontSize: '0.8rem',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 4,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      🚀 Launch Book
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Launch Modal */}
      {launchModalBook && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '2rem', borderRadius: '8px', maxWidth: 450, width: '90%' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 1rem 0' }}>Launch Book Volume</h2>
            <p style={{ fontSize: '0.9rem', color: '#4b5563', margin: '0 0 1rem 0' }}>
              Volume <strong>{launchModalBook.title}</strong> has reached full capacity. Confirm launch to freeze submissions and release this edition.
            </p>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                Event Launch ID (Optional):
              </label>
              <input
                type="text"
                placeholder="e.g. event-delhi-climate-summit-2026"
                value={eventLaunchId}
                onChange={(e) => setEventLaunchId(e.target.value)}
                style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                onClick={() => setLaunchModalBook(null)}
                style={{ padding: '0.5rem 1rem', border: '1px solid #d1d5db', background: '#fff', borderRadius: 4, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleLaunch}
                style={{ padding: '0.5rem 1rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 600, cursor: 'pointer' }}
              >
                Confirm Launch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Blank Book Modal */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '2rem', borderRadius: '8px', maxWidth: 600, width: '90%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 1rem 0' }}>Create Thematic Blank Book</h2>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'grid', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Theme Name:</label>
                  <input
                    required
                    style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                    value={formData.theme}
                    onChange={(e) => setFormData({ ...formData, theme: e.target.value })}
                    placeholder="e.g. Quantum Information & Cryptography"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Volume Title:</label>
                  <input
                    required
                    style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Frontiers in Quantum Information"
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Stream:</label>
                    <select
                      style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                      value={formData.stream}
                      onChange={(e) => setFormData({ ...formData, stream: e.target.value as AcademicStream })}
                    >
                      <option value="engineering_technology">Engineering & Technology</option>
                      <option value="medical_health">Medical & Health Sciences</option>
                      <option value="pure_applied_sciences">Pure & Applied Sciences</option>
                      <option value="humanities_social_sciences">Humanities & Social Sciences</option>
                      <option value="interdisciplinary">Interdisciplinary</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Capacity (Pages):</label>
                    <input
                      type="number"
                      min={50}
                      max={1000}
                      style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                      value={formData.capacityPages}
                      onChange={(e) => setFormData({ ...formData, capacityPages: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Min Qrate Score:</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                      value={formData.minQrateScore}
                      onChange={(e) => setFormData({ ...formData, minQrateScore: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Price (INR):</label>
                    <input
                      type="number"
                      style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                      value={formData.priceInr}
                      onChange={(e) => setFormData({ ...formData, priceInr: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Scope & Coverage:</label>
                  <textarea
                    required
                    style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: 4 }}
                    value={formData.scopeCoverage}
                    onChange={(e) => setFormData({ ...formData, scopeCoverage: e.target.value })}
                    rows={2}
                    placeholder="What the volume covers"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ padding: '0.5rem 1rem', border: '1px solid #d1d5db', background: '#fff', borderRadius: 4, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: '0.5rem 1rem', background: '#0d9488', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 600, cursor: 'pointer' }}
                >
                  Create Book
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
