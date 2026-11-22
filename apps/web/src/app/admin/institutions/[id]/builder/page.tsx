import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultInstitutionEngine, defaultScreenApisStore } from '@waims/db';
import { ArrowLeft } from 'lucide-react';
import { ProfileBuilder } from '../../../../../components/institution/profile-builder';

export const dynamic = 'force-dynamic';

export default async function InstitutionProfileBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const detail = defaultInstitutionEngine.getInstitutionDetail(id);
  if (!detail) notFound();

  const { institution } = detail;
  const initialData = defaultScreenApisStore.getProfileBuilderData(id);

  return (
    <>
      <div className="p-page-title">
        <Link href={`/admin/institutions/${id}`} className="p-back" aria-label="Back to institution">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate">{institution.name} · SDUI Profile Builder</h1>
          <p className="sub text-[13px] text-ink-2">
            Design public front page with verified institutional components and guardrails.
          </p>
        </div>
      </div>

      <ProfileBuilder
        institutionId={id}
        institutionName={institution.name}
        initialData={initialData}
      />
    </>
  );
}
