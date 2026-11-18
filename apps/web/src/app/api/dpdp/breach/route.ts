import { NextRequest, NextResponse } from 'next/server';
import {
  DataBreachSeveritySchema,
  checkRateLimit,
} from '@waims/types';
import {
  DataBreachReporter,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const g_dpdp = globalThis as unknown as { __waimsBreachReporter?: DataBreachReporter };
const globalBreachReporter = (g_dpdp.__waimsBreachReporter ??= new DataBreachReporter());

const BreachRequestSchema = z.object({
  severity: DataBreachSeveritySchema,
  affectedCount: z.number().int().nonnegative(),
  dataCategories: z.array(z.string()).min(1),
  containmentAction: z.string().min(5),
  remedialMeasures: z.string().min(5),
  dpoSignOff: z.string().optional(),
  principalNameForNotice: z.string().optional().default('Data Principal'),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'dpdp-breach' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  try {
    const rawBody = await request.json();
    const parsed = BreachRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const {
      severity,
      affectedCount,
      dataCategories,
      containmentAction,
      remedialMeasures,
      dpoSignOff,
      principalNameForNotice,
    } = parsed.data;

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/dpdp/breach/report', {
        severity,
        affected_count: affectedCount,
        data_categories: dataCategories,
        containment_action: containmentAction,
        remedial_measures: remedialMeasures,
        dpo_sign_off: dpoSignOff,
      }, 3000);
      if (workerRes.ok) {
        const report = await workerRes.json();
        const notices = globalBreachReporter.generatePrincipalNotification({
          principalName: principalNameForNotice,
          incidentId: report.incident_id,
          compromisedCategories: dataCategories,
          recommendedAction: remedialMeasures,
        });
        return NextResponse.json({ report, notices });
      }
    } catch {
      // Local fallback
    }

    const report = globalBreachReporter.generateBreachReport({
      severity,
      affectedPrincipalsCount: affectedCount,
      dataCategories,
      containmentAction,
      remedialMeasures,
      dpoSignOff,
    });

    const notices = globalBreachReporter.generatePrincipalNotification({
      principalName: principalNameForNotice,
      incidentId: report.incidentId,
      compromisedCategories: dataCategories,
      recommendedAction: remedialMeasures,
    });

    return NextResponse.json({ report, notices });
  } catch {
    return NextResponse.json({ error: 'Unable to generate breach report' }, { status: 500 });
  }
}

