import { NextRequest, NextResponse } from 'next/server';
import { isDemoSeedAllowed, seedDemoDataThroughStores } from '@waims/db';

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const forceFlag = url.searchParams.get('force') === '1' || req.headers.get('x-force-demo') === '1';

  const env = {
    ...process.env,
    ...(forceFlag ? { WAIMS_FORCE_DEMO: '1' } : {}),
  };

  if (!isDemoSeedAllowed(env)) {
    return NextResponse.json(
      { error: 'Demo data seeding is disabled in production environment.' },
      { status: 403 }
    );
  }

  try {
    const result = await seedDemoDataThroughStores(env);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to populate demo data through stores' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
