import { NextRequest, NextResponse } from 'next/server';
import {
  NarrationTypeSchema,
  checkRateLimit,
} from '@waims/types';
import {
  evaluateAudioDistributionEligibility,
  verifySpokenAiDisclosure,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const RequestSchema = z.object({
  narrationType: NarrationTypeSchema.default('ai_generated'),
  leadTranscript: z.string().optional(),
  spokenDisclosureVerified: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dist-audio-elig' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid audio eligibility request', details: parsed.error.format() }, { status: 400 });
    }

    const { narrationType, leadTranscript } = parsed.data;
    let spokenVerified = parsed.data.spokenDisclosureVerified;
    if (spokenVerified === undefined) {
      spokenVerified = verifySpokenAiDisclosure(leadTranscript || '');
    }

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/distribution/audio/evaluate-eligibility', {
        narration_type: narrationType,
        lead_transcript: leadTranscript,
        spoken_disclosure_verified: spokenVerified,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const channels = evaluateAudioDistributionEligibility(narrationType, spokenVerified);
    return NextResponse.json({
      narrationType,
      spokenDisclosureVerified: spokenVerified,
      channels,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to evaluate audio eligibility' }, { status: 500 });
  }
}

