import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultInstitutionEngine, defaultScreenApisStore } from '@waims/db';
import { ArrowLeft } from 'lucide-react';
import { InstitutionResearchDashboard } from '../../../../../components/institution/institution-research-dashboard';

export const dynamic = 'force-dynamic';

export default async function InstitutionResearchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const detail = defaultInstitutionEngine.getInstitutionDetail(id);
  if (!detail) notFound();

  const { institution } = detail;
  const { summary, publications } = defaultScreenApisStore.getInstitutionResearch(id);

  return (
    <>
      <div className="p-page-title">
        <Link href={`/admin/institutions/${id}`} className="p-back" aria-label="Back to institution">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate">{institution.name} · Research Output & Accreditation</h1>
          <p className="sub text-[13px] text-ink-2">
            NAAC Criterion 3.4, NBA Criterion 5, and NIRF Research & Professional Practice reports.
          </p>
        </div>
      </div>

      <InstitutionResearchDashboard
        institutionId={id}
        institutionName={institution.name}
        initialSummary={summary}
        initialPublications={publications}
      />
    </>
  );
}
