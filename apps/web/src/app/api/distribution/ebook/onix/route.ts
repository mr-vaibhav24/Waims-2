import { NextRequest, NextResponse } from 'next/server';
import {
  OnixProductSchema,
  checkRateLimit,
} from '@waims/types';
import {
  generateOnix3Xml,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dist-onix' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = OnixProductSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid ONIX product format', details: parsed.error.format() }, { status: 400 });
    }

    const product = parsed.data;

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/distribution/ebook/generate-onix', {
        record_reference: product.recordReference,
        isbn13: product.isbn13,
        title: product.title,
        subtitle: product.subtitle,
        contributors: product.contributors,
        publication_date: product.publicationDate,
        publisher: product.publisher,
        subject_code_bisac: product.subjectCodeBisac,
        subject_code_thema: product.subjectCodeThema,
        description: product.description,
        price_inr: product.priceInr,
        price_usd: product.priceUsd,
        language: product.language,
        product_form: product.productForm,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const xml = generateOnix3Xml(product);
    return NextResponse.json({ xml_payload: xml });
  } catch {
    return NextResponse.json({ error: 'Unable to generate ONIX metadata' }, { status: 500 });
  }
}

