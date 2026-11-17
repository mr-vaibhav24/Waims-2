'use client';

import React, { useState, useEffect } from 'react';
import {
  type PaginationManifest,
  STANDARD_TRIM_SIZES,
} from '@waims/types';
import {
  BookOpen,
  Layout,
  FileText,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Languages,
  Maximize2,
} from 'lucide-react';

export default function BookPaginationPreviewPage() {
  const [selectedTemplate, setSelectedTemplate] = useState('academic-monograph');
  const [selectedTrim, setSelectedTrim] = useState('royal');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [manifest, setManifest] = useState<PaginationManifest | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [cachedHit, setCachedHit] = useState(false);
  const [renderTime, setRenderTime] = useState(0);

  const sampleChaptersEn = [
    {
      id: 'ch-1',
      title: 'Chapter 1: The Epistemological Turn',
      author: 'Prof. David R. Sterling',
      html: `
        <h2 id="sec-1-1">1.1 Introduction to Foundationalism</h2>
        <p>The quest for epistemic certainty has characterized Western philosophy since the Cartesian revolution. Foundationalism posits a superstructure of justified beliefs resting upon an indubitable bedrock of basic beliefs.</p>
        <p>Contemporary critics argue that foundationalism fails to account for the holistic nature of scientific verification. When theoretical predictions diverge from experimental observation, the auxiliary hypotheses are adjusted rather than discarding fundamental axioms.<sup>1</sup></p>
        <h2 id="sec-1-2">1.2 Coherence and Justification</h2>
        <p>In response to foundationalist limitations, coherentist epistemology conceives of human knowledge as an interconnected web rather than an architectural pyramid. Every node in the network derives validity from its reciprocal relationships with neighboring propositions.</p>
        <p>Scholarly publishing occupies a pivotal node in this web. By peer-reviewing experimental paradigms, institutions curate reliable nodes in the epistemic commons.</p>
      `,
      footnotes: [
        { index: 1, text: 'Quine, W.V.O. "Two Dogmas of Empiricism", Philosophical Review 60 (1951): 20–43.' },
      ],
    },
    {
      id: 'ch-2',
      title: 'Chapter 2: Computational Hermeneutics',
      author: 'Prof. David R. Sterling',
      html: `
        <h2 id="sec-2-1">2.1 Digital Synthesis of Texts</h2>
        <p>The advent of large language architectures presents profound questions regarding textual agency and editorial provenance. Can algorithmic systems meaningfully interpret semantic nuances, or do they merely execute statistical pattern continuation?</p>
        <p>Within academic book publishing, pagination represents a deterministic bridge between fluid textual representations and immutable physical spreads. Page budgets dictate reader pacing, visual hierarchy, and bibliographical clarity.</p>
      `,
    },
  ];

  const sampleChaptersHi = [
    {
      id: 'ch-1-hi',
      title: 'प्रथम अध्याय: भारतीय ज्ञानमीमांसा',
      author: 'डॉ. राजेश शर्मा',
      html: `
        <h2 id="sec-hi-1">१.१ प्रमाण और सत्य का अन्वेषण</h2>
        <p>भारतीय दर्शन में ज्ञानमीमांसा का केंद्रीय प्रश्न यह है कि वैध ज्ञान की प्राप्ति के साधन क्या हैं। प्रत्यक्ष, अनुमान, उपमान और शब्द प्रमाण के माध्यम से सत्य का साक्षात्कार किया जाता है।</p>
        <p>न्याय दर्शन के अनुसार प्रत्येक यथार्थ ज्ञान किसी वस्तु के वास्तविक स्वरूप को उद्घाटित करता है। इस परंपरा में शास्त्रीय ग्रंथों का मुद्रण और संपादन अत्यंत सूक्ष्म नियमों के अधीन रहा है।<sup>१</sup></p>
        <h2 id="sec-hi-2">१.२ देवनागरी लिपि और आधुनिक मुद्रण</h2>
        <p>देवनागरी लिपि में संयुक्त वर्णों की संरचना और मात्राओं का संयोजन विशिष्ट मुद्रण कौशल की मांग करता है। इस प्रणाली में शब्दों के बीच में अनुचित हायफनेशन (विराम चिह्न) का निषेध है, जिससे पाठ की सुवाच्यता सुरक्षित रहती है।</p>
      `,
      footnotes: [
        { index: 1, text: 'गौतम मुनि विरचित न्यायसूत्र, वात्स्यायन भाष्य (संपादित संस्करण, २०२२)।' },
      ],
    },
  ];

  const fetchPagination = async () => {
    setLoading(true);
    try {
      const chapters = language === 'hi' ? sampleChaptersHi : sampleChaptersEn;
      const res = await fetch('/api/books/demo-book/pagination', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookTitle: language === 'hi' ? 'भारतीय ज्ञानमीमांसा के मूल तत्व' : 'The Architecture of Academic Truth',
          templateId: selectedTemplate,
          language,
          chapters,
          customSettings: {
            trimSize: STANDARD_TRIM_SIZES[selectedTrim as keyof typeof STANDARD_TRIM_SIZES] || STANDARD_TRIM_SIZES.royal,
          },
        }),
      });
      const data = await res.json();
      if (data.success && data.manifest) {
        setManifest(data.manifest);
        setCachedHit(data.cached);
        setRenderTime(data.renderTimeMs);
        setCurrentPageIndex(0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPagination();
  }, [selectedTemplate, selectedTrim, language]);

  const currentPage = manifest?.pages[currentPageIndex];
  const nextPage = manifest?.pages[currentPageIndex + 1];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      {/* Top Header */}
      <div className="max-w-7xl mx-auto mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-teal-400 font-mono text-xs tracking-wider uppercase">
            <Layout className="w-4 h-4" />
            <span>P2-T10 · Book Templates & Pagination Engine</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 mt-1">Book Layout & Pagination Preview</h1>
          <p className="text-sm text-slate-400">
            CSS Paged Media rendering, running headers, footers, footnote distribution, and Devanagari shaping.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              language === 'hi'
                ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <Languages className="w-4 h-4 text-amber-400" />
            <span>{language === 'hi' ? 'Hindi (हिंदी)' : 'English'}</span>
          </button>

          <button
            onClick={fetchPagination}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-paginate</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Controls Sidebar */}
        <div className="lg:col-span-1 space-y-6">
          {/* Template Selector */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-400" />
              Book Template
            </h2>
            <div className="space-y-2">
              <label
                className={`block p-3 rounded-lg border cursor-pointer transition ${
                  selectedTemplate === 'academic-monograph'
                    ? 'bg-teal-950/40 border-teal-500 text-teal-200'
                    : 'bg-slate-800/40 border-slate-700 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="template"
                  value="academic-monograph"
                  checked={selectedTemplate === 'academic-monograph'}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="hidden"
                />
                <div className="font-semibold text-sm">Academic Monograph</div>
                <div className="text-xs text-slate-400 mt-1">
                  Royal trim (6.14 × 9.21 in), alternating headers, bottom footnotes, formal serif typography.
                </div>
              </label>

              <label
                className={`block p-3 rounded-lg border cursor-pointer transition ${
                  selectedTemplate === 'general-trade'
                    ? 'bg-teal-950/40 border-teal-500 text-teal-200'
                    : 'bg-slate-800/40 border-slate-700 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="template"
                  value="general-trade"
                  checked={selectedTemplate === 'general-trade'}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="hidden"
                />
                <div className="font-semibold text-sm">General Trade & Edited</div>
                <div className="text-xs text-slate-400 mt-1">
                  Demy Octavo (5.5 × 8.5 in), modern chapter badges, author byline boxes, flexible grids.
                </div>
              </label>
            </div>
          </div>

          {/* Trim Size Selector */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
              <Maximize2 className="w-4 h-4 text-teal-400" />
              Trim Size
            </h2>
            <select
              value={selectedTrim}
              onChange={(e) => setSelectedTrim(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-teal-500"
            >
              {Object.entries(STANDARD_TRIM_SIZES).map(([key, trim]) => (
                <option key={key} value={key}>
                  {trim.name} ({trim.widthMm} × {trim.heightMm} mm)
                </option>
              ))}
            </select>
          </div>

          {/* Manifest & Metrics */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-400" />
              Pagination Metrics
            </h2>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-800">
                <span className="text-slate-400">Total Pages:</span>
                <p className="text-slate-100 font-bold text-base mt-0.5">{manifest?.totalPages || 0}</p>
              </div>
              <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-800">
                <span className="text-slate-400">Total Words:</span>
                <p className="text-slate-100 font-bold text-base mt-0.5">{manifest?.totalWords || 0}</p>
              </div>
              <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-800">
                <span className="text-slate-400">Cache Status:</span>
                <p className={`font-semibold mt-0.5 ${cachedHit ? 'text-emerald-400' : 'text-blue-400'}`}>
                  {cachedHit ? 'Cache Hit' : 'Computed Fresh'}
                </p>
              </div>
              <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-800">
                <span className="text-slate-400">Render Time:</span>
                <p className="text-slate-100 font-semibold mt-0.5">{renderTime} ms</p>
              </div>
            </div>

            {/* Deep Link Chapter Jump */}
            {manifest && Object.keys(manifest.chapterMap).length > 0 && (
              <div className="pt-2 border-t border-slate-800">
                <span className="text-xs text-slate-400 block mb-2 font-medium">Jump to Chapter:</span>
                <div className="space-y-1">
                  {Object.entries(manifest.chapterMap).map(([id, info]) => (
                    <button
                      key={id}
                      onClick={() => setCurrentPageIndex(info.startPage - 1)}
                      className="w-full text-left flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                    >
                      <span className="truncate">{info.title}</span>
                      <span className="text-teal-400 font-mono ml-2">p.{info.startPage}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Reader Spread Preview */}
        <div className="lg:col-span-3 space-y-4">
          {/* Reader Pagination Toolbar */}
          <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                disabled={currentPageIndex <= 0}
                onClick={() => setCurrentPageIndex((prev) => Math.max(0, prev - 2))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                disabled={!manifest || currentPageIndex >= manifest.pages.length - 2}
                onClick={() => setCurrentPageIndex((prev) => Math.min((manifest?.pages.length || 1) - 1, prev + 2))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <span className="text-xs text-slate-400 ml-2">
                Pages {currentPageIndex + 1}–{Math.min(currentPageIndex + 2, manifest?.totalPages || 1)} of {manifest?.totalPages || 0}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-teal-950/80 border border-teal-500/30 text-teal-300">
                Two-Page Spread View (Verso & Recto)
              </span>
            </div>
          </div>

          {/* Book Spread */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-2xl">
            {/* Left Page (Verso) */}
            <div className="bg-white text-slate-900 rounded-lg p-8 shadow-md min-h-[520px] flex flex-col justify-between border border-slate-200 font-serif">
              {currentPage ? (
                <>
                  <div className="border-b border-slate-200 pb-2 text-[10px] tracking-wider uppercase text-slate-500 text-center font-sans">
                    {currentPage.runningHeader || '—'}
                  </div>
                  <div
                    className="flex-1 my-4 text-xs leading-relaxed text-slate-800"
                    dangerouslySetInnerHTML={{ __html: currentPage.htmlContent }}
                  />
                  <div className="text-center text-[11px] font-sans text-slate-600 font-medium pt-2 border-t border-slate-100">
                    {currentPage.runningFooter}
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-xs italic">
                  Blank Verso Page
                </div>
              )}
            </div>

            {/* Right Page (Recto) */}
            <div className="bg-white text-slate-900 rounded-lg p-8 shadow-md min-h-[520px] flex flex-col justify-between border border-slate-200 font-serif">
              {nextPage ? (
                <>
                  <div className="border-b border-slate-200 pb-2 text-[10px] tracking-wider uppercase text-slate-500 text-center font-sans">
                    {nextPage.runningHeader || '—'}
                  </div>
                  <div
                    className="flex-1 my-4 text-xs leading-relaxed text-slate-800"
                    dangerouslySetInnerHTML={{ __html: nextPage.htmlContent }}
                  />
                  <div className="text-center text-[11px] font-sans text-slate-600 font-medium pt-2 border-t border-slate-100">
                    {nextPage.runningFooter}
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-xs italic">
                  End of Publication
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
