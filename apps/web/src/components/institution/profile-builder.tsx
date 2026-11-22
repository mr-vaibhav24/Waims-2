'use client';

import React, { useState } from 'react';
import type { ProfileBuilderData } from '@waims/types';
import {
  Layout,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Save,
  CheckCircle,
  Eye,
  Settings,
  BookOpen,
  Users,
  Award,
  Calendar,
  Mail,
  Heading,
  FileText,
} from 'lucide-react';

export interface BlockItem {
  id: string;
  type: 'hero' | 'about' | 'stats' | 'featured_books' | 'scholars' | 'events' | 'contact';
  title: string;
  subtitle?: string;
  content?: string;
  settings?: Record<string, unknown>;
}

interface Props {
  institutionId: string;
  institutionName: string;
  initialData?: ProfileBuilderData | null;
}

const DEFAULT_BLOCKS: BlockItem[] = [
  {
    id: 'block-hero-1',
    type: 'hero',
    title: 'Excellence in Academic Research & Publishing',
    subtitle: 'Fostering interdisciplinary inquiry, peer-reviewed scholarship, and global dissemination.',
    settings: {
      ctaText: 'Explore Published Research',
      ctaLink: '#publications',
    },
  },
  {
    id: 'block-stats-1',
    type: 'stats',
    title: 'Institutional Research Highlights',
    settings: {
      publicationsCount: '150+',
      scholarsCount: '65',
      citationsCount: '1,200+',
      accreditation: 'NAAC A++ Grade',
    },
  },
  {
    id: 'block-about-1',
    type: 'about',
    title: 'About Our Academic Mission',
    content: 'Dedicated to advancing fundamental and applied knowledge through rigorous peer review, ethical publication practices, and open scholarly communication.',
  },
  {
    id: 'block-books-1',
    type: 'featured_books',
    title: 'Featured Publications & Monographs',
    subtitle: 'Peer-reviewed scholarly output from our faculty and research scholars.',
  },
  {
    id: 'block-scholars-1',
    type: 'scholars',
    title: 'Distinguished Faculty & Research Leads',
    subtitle: 'Leading thinkers across science, engineering, humanities, and social sciences.',
  },
  {
    id: 'block-contact-1',
    type: 'contact',
    title: 'Dean of Research & Publication Desk',
    content: 'Contact our institutional editorial board for collaborations, manuscript submissions, or archive access.',
    settings: {
      email: 'research@institution.edu',
      phone: '+91 (11) 2345-6789',
      location: 'Administrative Block, University Campus',
    },
  },
];

export function ProfileBuilder({ institutionId, institutionName, initialData }: Props) {
  const [blocks, setBlocks] = useState<BlockItem[]>(() => {
    if (initialData?.puckBlocks && Array.isArray((initialData.puckBlocks as { items?: BlockItem[] }).items)) {
      return (initialData.puckBlocks as { items: BlockItem[] }).items;
    }
    return DEFAULT_BLOCKS;
  });

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(blocks[0]?.id || null);
  const [isPublished, setIsPublished] = useState<boolean>(initialData?.published ?? false);
  const [version, setVersion] = useState<number>(initialData?.version ?? 1);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const selectedBlock = useMemoBlock(blocks, selectedBlockId);

  function useMemoBlock(list: BlockItem[], id: string | null) {
    return list.find((b) => b.id === id) || null;
  }

  const handleAddBlock = (type: BlockItem['type']) => {
    const newId = `block-${type}-${Date.now().toString(36)}`;
    const titles: Record<BlockItem['type'], string> = {
      hero: 'Academic Welcome Banner',
      about: 'About Department / Vision',
      stats: 'Key Performance Indicators',
      featured_books: 'Departmental Bookshelf',
      scholars: 'Faculty Directory',
      events: 'Upcoming Seminars & Conferences',
      contact: 'Institutional Contact & Inquiries',
    };

    const newBlock: BlockItem = {
      id: newId,
      type,
      title: titles[type],
      subtitle: type === 'hero' ? 'Add a compelling description of your research domain.' : undefined,
    };

    setBlocks((prev) => [...prev, newBlock]);
    setSelectedBlockId(newId);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    const reordered = [...blocks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setBlocks(reordered);
  };

  const handleDelete = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    if (selectedBlockId === id) {
      setSelectedBlockId(blocks.find((b) => b.id !== id)?.id || null);
    }
  };

  const handleUpdateSelected = (patch: Partial<BlockItem>) => {
    if (!selectedBlockId) return;
    setBlocks((prev) =>
      prev.map((b) => (b.id === selectedBlockId ? { ...b, ...patch } : b))
    );
  };

  const handleSave = async (publishNow = false) => {
    setIsSaving(true);
    setSaveSuccess(false);

    const payload: ProfileBuilderData = {
      institutionId,
      version: publishNow ? version + 1 : version,
      puckBlocks: { items: blocks } as Record<string, unknown>,
      published: publishNow ? true : isPublished,
      updatedAt: new Date().toISOString(),
    };

    try {
      const res = await fetch(`/api/institutions/${institutionId}/profile-builder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveSuccess(true);
        if (publishNow) {
          setIsPublished(true);
          setVersion((v) => v + 1);
        }
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch {
      // Fallback
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid gap-6">
      {/* Top action toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-ink">{institutionName} Profile Frontpage</span>
          <span className="text-[12px] text-ink-2">Version {version}</span>
          <span className={`p-badge ${isPublished ? 'ok' : 'warn'}`}>
            {isPublished ? 'Published Live' : 'Draft Mode'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {saveSuccess && (
            <span className="flex items-center gap-1 text-[12.5px] font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle size={14} /> Saved successfully!
            </span>
          )}
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="p-btn secondary slim flex items-center gap-1.5"
          >
            <Save size={13} />
            {isSaving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={isSaving}
            className="p-btn primary slim flex items-center gap-1.5"
          >
            <Eye size={13} />
            Publish Live
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr_320px]">
        {/* Left Library of Allowed Blocks */}
        <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-4">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            <Layout size={15} />
            Add Section Block
          </h2>
          <p className="text-[12px] text-ink-2">Allowed institutional components:</p>

          <div className="grid gap-2">
            {[
              { type: 'hero' as const, label: 'Hero Banner', icon: Heading, desc: 'Introductory banner with CTA' },
              { type: 'about' as const, label: 'About / Mission', icon: FileText, desc: 'Institutional narrative' },
              { type: 'stats' as const, label: 'Key Metrics', icon: Award, desc: 'Accreditation & output counters' },
              { type: 'featured_books' as const, label: 'Featured Books', icon: BookOpen, desc: 'Auto-populated bookshelf' },
              { type: 'scholars' as const, label: 'Scholars Grid', icon: Users, desc: 'Faculty profiles & departments' },
              { type: 'events' as const, label: 'Seminars & Events', icon: Calendar, desc: 'Academic conferences' },
              { type: 'contact' as const, label: 'Contact Desk', icon: Mail, desc: 'Dean office & editorial desk' },
            ].map(({ type, label, icon: Icon, desc }) => (
              <button
                key={type}
                type="button"
                onClick={() => handleAddBlock(type)}
                className="flex items-start gap-2.5 rounded-[9px] border border-[var(--p-border)] p-2.5 text-left transition hover:border-accent hover:bg-[var(--p-hover)]"
              >
                <span className="grid h-7 w-7 flex-none place-items-center rounded-[6px] bg-accent-soft text-accent">
                  <Icon size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-ink">{label}</span>
                  <span className="block truncate text-[11px] text-ink-2">{desc}</span>
                </span>
                <Plus size={14} className="ml-auto text-ink-2" />
              </button>
            ))}
          </div>
        </div>

        {/* Center Live Canvas Preview */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-ink">Active Page Canvas ({blocks.length} sections)</h2>
            <span className="text-[12px] text-ink-2">Drag or reorder blocks to compose page</span>
          </div>

          <div className="grid gap-3">
            {blocks.map((block, index) => {
              const isSelected = block.id === selectedBlockId;
              return (
                <div
                  key={block.id}
                  onClick={() => setSelectedBlockId(block.id)}
                  className={`group relative cursor-pointer rounded-[12px] border p-5 transition-all ${
                    isSelected
                      ? 'border-accent bg-[var(--p-card-bg)] shadow-md ring-1 ring-accent'
                      : 'border-[var(--p-border)] bg-[var(--p-card-bg)] hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[var(--p-border)] pb-2.5">
                    <span className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-accent">
                      {block.type.replace(/_/g, ' ')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMove(index, 'up');
                        }}
                        disabled={index === 0}
                        aria-label="Move section up"
                        className="rounded p-1 text-ink-2 hover:bg-[var(--p-hover)] disabled:opacity-30"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMove(index, 'down');
                        }}
                        disabled={index === blocks.length - 1}
                        aria-label="Move section down"
                        className="rounded p-1 text-ink-2 hover:bg-[var(--p-hover)] disabled:opacity-30"
                      >
                        <ChevronDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(block.id);
                        }}
                        aria-label="Delete section"
                        className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <h3 className="text-[17px] font-semibold text-ink">{block.title}</h3>
                    {block.subtitle && <p className="mt-1 text-[13px] text-ink-2">{block.subtitle}</p>}
                    {block.content && (
                      <p className="mt-2 line-clamp-2 text-[13px] text-ink-2 leading-relaxed">
                        {block.content}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Section Inspector Panel */}
        <div className="flex flex-col gap-4 rounded-[12px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-4">
          <div className="flex items-center gap-1.5 border-b border-[var(--p-border)] pb-3 text-[14px] font-semibold text-ink">
            <Settings size={15} />
            Block Inspector
          </div>

          {selectedBlock ? (
            <div className="grid gap-3.5 text-[13px]">
              <div>
                <label className="block text-[12px] font-medium text-ink-2">Section Headline</label>
                <input
                  type="text"
                  value={selectedBlock.title}
                  onChange={(e) => handleUpdateSelected({ title: e.target.value })}
                  className="mt-1 w-full rounded-[8px] border border-[var(--p-border)] bg-transparent px-3 py-1.5 text-ink outline-none focus:border-accent"
                />
              </div>

              {selectedBlock.subtitle !== undefined && (
                <div>
                  <label className="block text-[12px] font-medium text-ink-2">Subtitle / Tagline</label>
                  <input
                    type="text"
                    value={selectedBlock.subtitle || ''}
                    onChange={(e) => handleUpdateSelected({ subtitle: e.target.value })}
                    className="mt-1 w-full rounded-[8px] border border-[var(--p-border)] bg-transparent px-3 py-1.5 text-ink outline-none focus:border-accent"
                  />
                </div>
              )}

              {selectedBlock.content !== undefined && (
                <div>
                  <label className="block text-[12px] font-medium text-ink-2">Content Narrative</label>
                  <textarea
                    rows={4}
                    value={selectedBlock.content || ''}
                    onChange={(e) => handleUpdateSelected({ content: e.target.value })}
                    className="mt-1 w-full rounded-[8px] border border-[var(--p-border)] bg-transparent px-3 py-1.5 text-ink outline-none focus:border-accent"
                  />
                </div>
              )}

              <div className="rounded-[8px] border border-stone-200 bg-stone-50 p-2.5 text-[11.5px] text-ink-2 dark:border-stone-800 dark:bg-stone-900/40">
                🔒 Guardrails active: strictly token-based styling. No custom scripts, inline styles, or unsafe tags allowed per ASVS L2.
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-[12.5px] text-ink-2">
              Select a section block from the canvas to edit its properties.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
