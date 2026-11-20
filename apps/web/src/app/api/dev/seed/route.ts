import { NextRequest, NextResponse } from 'next/server';
import { isDemoSeedAllowed, seedDemoDataThroughStores } from '@waims/db';

export async function POST(req: NextRequest) {
  // Production can only be forced from the server's own environment, never from a request
  void req;
  const env = process.env;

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
