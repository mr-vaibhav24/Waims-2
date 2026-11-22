'use client';

import React, { useState, useMemo } from 'react';
import type { InstitutionResearchPublication, InstitutionResearchSummary } from '@waims/types';
import {
  BookOpen,
  FileText,
  Download,
  Users,
  Award,
  Filter,
  Eye,
  Headphones,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';

interface Props {
  institutionId: string;
  institutionName: string;
  initialSummary: InstitutionResearchSummary;
  initialPublications: InstitutionResearchPublication[];
}

export function InstitutionResearchDashboard({
  institutionId,
  institutionName,
  initialSummary,
  initialPublications,
}: Props) {
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  const filteredPublications = useMemo(() => {
    return initialPublications.filter((p) => {
      if (selectedDept !== 'all' && p.department !== selectedDept) return false;
      if (selectedYear !== 'all' && String(p.year) !== selectedYear) return false;
      if (selectedType !== 'all' && p.type !== selectedType) return false;
      return true;
    });
  }, [initialPublications, selectedDept, selectedYear, selectedType]);

  const activeScholars = useMemo(() => {
    return new Set(filteredPublications.flatMap((p) => p.authors)).size;
  }, [filteredPublications]);

  const totalReads = useMemo(() => {
    return filteredPublications.reduce((acc, p) => acc + p.reads, 0);
  }, [filteredPublications]);

  const totalListenMin = useMemo(() => {
    return filteredPublications.reduce((acc, p) => acc + p.listenMinutes, 0);
  }, [filteredPublications]);

  const isbnCount = useMemo(() => {
    return filteredPublications.filter((p) => !!p.isbn).length;
  }, [filteredPublications]);

  const doiCount = useMemo(() => {
    return filteredPublications.filter((p) => !!p.doi).length;
  }, [filteredPublications]);

  const exportUrl = (format: 'naac' | 'nirf' | 'general') =>
    `/api/institutions/${institutionId}/research/export?format=${format}`;

  return (
    <div className="grid gap-6">
      {/* Bento Stat Counters */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <BookOpen size={14} className="text-accent" aria-hidden="true" />
            Publications
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {filteredPublications.length}
          </div>
          <div className="text-[11px] text-ink-2">Accredited outputs</div>
        </div>

        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <Award size={14} className="text-amber-500" aria-hidden="true" />
            ISBN Registered
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {isbnCount}
          </div>
          <div className="text-[11px] text-ink-2">National catalog registry</div>
        </div>

        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <CheckCircle size={14} className="text-emerald-500" aria-hidden="true" />
            DOI Indexed
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {doiCount}
          </div>
          <div className="text-[11px] text-ink-2">Crossref persistent IDs</div>
        </div>

        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <Users size={14} className="text-blue-500" aria-hidden="true" />
            Active Scholars
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {activeScholars}
          </div>
          <div className="text-[11px] text-ink-2">Faculty & research leads</div>
        </div>

        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <Eye size={14} className="text-ink-2" aria-hidden="true" />
            Readership
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {totalReads.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-ink-2">Full text reads</div>
        </div>

        <div className="p-card solid">
          <div className="flex items-center gap-1.5 text-[12px] text-ink-2">
            <Headphones size={14} className="text-purple-500" aria-hidden="true" />
            Audio Output
          </div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-ink">
            {totalListenMin} min
          </div>
          <div className="text-[11px] text-ink-2">Accessible listen time</div>
        </div>
      </div>

      {/* Quality Grade Distribution Card */}
      <div className="p-card solid flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink">Qrate Academic Review Distribution</h2>
          <span className="text-[12px] text-ink-2">Peer evaluated per UGC / NAAC standards</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[10px] border border-emerald-500/20 bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
            <div className="text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">Grade A+ (Distinguished)</div>
            <div className="text-[20px] font-bold text-emerald-800 dark:text-emerald-300">
              {initialSummary.qrateDistribution['A+'] || 0}
            </div>
          </div>
          <div className="rounded-[10px] border border-blue-500/20 bg-blue-50/50 p-3 dark:bg-blue-950/20">
            <div className="text-[11.5px] font-medium text-blue-700 dark:text-blue-400">Grade A (High Impact)</div>
            <div className="text-[20px] font-bold text-blue-800 dark:text-blue-300">
              {initialSummary.qrateDistribution['A'] || 0}
            </div>
          </div>
          <div className="rounded-[10px] border border-amber-500/20 bg-amber-50/50 p-3 dark:bg-amber-950/20">
            <div className="text-[11.5px] font-medium text-amber-700 dark:text-amber-400">Grade B (Peer Reviewed)</div>
            <div className="text-[20px] font-bold text-amber-800 dark:text-amber-300">
              {initialSummary.qrateDistribution['B'] || 0}
            </div>
          </div>
          <div className="rounded-[10px] border border-stone-300 bg-stone-50 p-3 dark:bg-stone-900/40">
            <div className="text-[11.5px] font-medium text-stone-600 dark:text-stone-400">Under Review</div>
            <div className="text-[20px] font-bold text-stone-700 dark:text-stone-300">
              {initialSummary.qrateDistribution['Pending'] || 0}
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
            <Filter size={15} />
            Filters:
          </div>
          {/* Department Filter */}
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            aria-label="Filter by department"
            className="rounded-[8px] border border-[var(--p-border)] bg-transparent px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent"
          >
            <option value="all">All Departments</option>
            {initialSummary.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Year Filter */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter by academic year"
            className="rounded-[8px] border border-[var(--p-border)] bg-transparent px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent"
          >
            <option value="all">All Academic Years</option>
            {initialSummary.years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          {/* Publication Type */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter by publication type"
            className="rounded-[8px] border border-[var(--p-border)] bg-transparent px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent"
          >
            <option value="all">All Publication Types</option>
            <option value="book">Books</option>
            <option value="monograph">Monographs</option>
            <option value="edited_volume">Edited Volumes</option>
            <option value="conference_proceeding">Conference Proceedings</option>
          </select>
        </div>

        {/* Accreditation Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportUrl('naac')}
            download
            className="p-btn secondary slim flex items-center gap-1.5 text-[12.5px]"
            title="Download NAAC Criterion 3.4 Formatted CSV"
          >
            <Download size={13} />
            Export NAAC (CSV)
          </a>
          <a
            href={exportUrl('nirf')}
            download
            className="p-btn secondary slim flex items-center gap-1.5 text-[12.5px]"
            title="Download NIRF RPC Formatted CSV"
          >
            <Download size={13} />
            Export NIRF (CSV)
          </a>
          <a
            href={exportUrl('general')}
            download
            className="p-btn primary slim flex items-center gap-1.5 text-[12.5px]"
            title="Download Complete Research Data"
          >
            <FileText size={13} />
            Export Full Data
          </a>
        </div>
      </div>

      {/* Publications Table */}
      <section className="p-card solid !p-0 overflow-x-auto">
        <div className="flex items-center justify-between border-b border-[var(--p-border)] px-4 py-3">
          <h2 className="text-[15px] font-semibold text-ink">{institutionName} · Accredited Research Output List</h2>
          <span className="text-[12px] text-ink-2">{filteredPublications.length} publications matched</span>
        </div>
        {filteredPublications.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-ink-2">
            No publications found matching the selected filters.
          </div>
        ) : (
          <table className="p-table w-full text-[13px]">
            <thead>
              <tr>
                <th className="text-left">Title & Publisher</th>
                <th className="text-left">Authors</th>
                <th className="text-left">Department</th>
                <th className="text-center">Year</th>
                <th className="text-left">Identifiers</th>
                <th className="text-center">Qrate</th>
                <th className="text-right">Reads</th>
                <th className="text-right">Citations</th>
              </tr>
            </thead>
            <tbody>
              {filteredPublications.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-[280px]">
                    <div className="font-semibold text-ink line-clamp-2">{p.title}</div>
                    <div className="text-[11.5px] text-ink-2 capitalize">
                      {p.type.replace(/_/g, ' ')} · {p.publisher}
                    </div>
                  </td>
                  <td className="text-ink-2">{p.authors.join(', ')}</td>
                  <td>{p.department}</td>
                  <td className="text-center tabular-nums">{p.year}</td>
                  <td>
                    <div className="flex flex-col gap-0.5 text-[11.5px]">
                      {p.isbn && <span className="font-mono text-ink">ISBN: {p.isbn}</span>}
                      {p.doi && (
                        <a
                          href={`https://doi.org/${p.doi}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-accent hover:underline"
                        >
                          DOI <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="text-center">
                    <span
                      className={`p-badge ${
                        p.qrateGrade === 'A+' ? 'ok' : p.qrateGrade === 'A' ? 'brand' : ''
                      }`}
                    >
                      {p.qrateGrade}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{p.reads.toLocaleString('en-IN')}</td>
                  <td className="text-right tabular-nums font-semibold">{p.citationCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
