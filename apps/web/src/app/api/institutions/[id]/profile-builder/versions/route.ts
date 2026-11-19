import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const versions = defaultScreenApisStore.getProfileBuilderVersions(id);
  return NextResponse.json({ institutionId: id, versions });
}
