import { NextRequest, NextResponse } from 'next/server';
import { SearchQuerySchema, checkRateLimit } from '@waims/types';
import { searchBooksInMemory, SearchableBook } from '@waims/db';

// Static/sample dataset for development, staging and fallback search
const sampleCatalog: SearchableBook[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'Foundations of Computer Science and Machine Learning',
    subtitle: 'A Modern Comprehensive Guide for Researchers and Engineers',
    hindiTitle: 'कंप्यूटर विज्ञान एवं मशीन लर्निंग के मूल सिद्धांत',
    hindiDescription: 'शोधकर्ताओं और इंजीनियरों के लिए एक आधुनिक और व्यापक मार्गदर्शिका',
    description: 'Covers deep neural networks, distributed systems, algorithms, and computational complexity theory.',
    keywords: 'AI, machine learning, deep learning, computer science, algorithms, संगणन',
    slug: 'foundations-cs-ml',
    bookType: 'common',
    theme: 'Technology & AI',
    status: 'published',
    language: 'en',
    capacityPages: 350,
    currentPages: 280,
    coverUrl: '/images/covers/cs-ml.png',
    authorName: 'Dr. Aarav Sharma',
    createdAt: new Date('2026-01-15T00:00:00Z')
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    title: 'Vedic Mathematics and Modern Cryptography',
    subtitle: 'Bridging Ancient Algorithms with Post-Quantum Security',
    hindiTitle: 'वैदिक गणित और आधुनिक क्रिप्टोग्राफी',
    hindiDescription: 'प्राचीन सूत्रों एवं गणितीय विधियों का आधुनिक साइबर सुरक्षा में अनुप्रयोग',
    description: 'Explores sutras from Vedic mathematics applied to fast cryptographic multiplication and post-quantum lattices.',
    keywords: 'Vedic math, cryptography, quantum, सुरक्षा, गणित',
    slug: 'vedic-math-cryptography',
    bookType: 'individual',
    theme: 'Mathematics & Cyber Security',
    status: 'published',
    language: 'hi',
    capacityPages: 220,
    currentPages: 195,
    coverUrl: '/images/covers/vedic-math.png',
    authorName: 'Prof. Ramesh Chandra',
    createdAt: new Date('2026-02-10T00:00:00Z')
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    title: 'Indian Constitutional Law: Jurisprudence and Evolution',
    subtitle: 'Critical Essays on Supreme Court Precedents and Social Justice',
    hindiTitle: 'भारतीय संवैधानिक विधि: न्यायशास्त्र और विकास',
    hindiDescription: 'सर्वोच्च न्यायालय के ऐतिहासिक निर्णयों एवं सामाजिक न्याय पर विश्लेषणात्मक निबंध',
    description: 'Comprehensive analysis of constitutional fundamental rights, federalism, and public interest litigation.',
    keywords: 'Law, constitution, judiciary, संविधान, न्याय',
    slug: 'indian-constitutional-law',
    bookType: 'common',
    theme: 'Law & Governance',
    status: 'published',
    language: 'en',
    capacityPages: 400,
    currentPages: 310,
    coverUrl: '/images/covers/const-law.png',
    authorName: 'Adv. Priya Deshmukh',
    createdAt: new Date('2026-03-01T00:00:00Z')
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    title: 'Renewable Energy Systems and Climate Policy in South Asia',
    subtitle: 'Solar, Wind, and Green Hydrogen Economics for 2030',
    hindiTitle: 'नवीकरणीय ऊर्जा प्रणालियाँ एवं दक्षिण एशिया में जलवायु नीति',
    hindiDescription: 'सौर, पवन एवं हरित हाइड्रोजन का आर्थिक एवं पर्यावरणीय अध्ययन',
    description: 'Policy frameworks and engineering challenges for grid transition and carbon neutrality.',
    keywords: 'Renewable energy, solar, wind, climate change, पर्यावरण, सौर ऊर्जा',
    slug: 'renewable-energy-south-asia',
    bookType: 'institutional',
    theme: 'Environmental Science',
    status: 'published',
    language: 'en',
    capacityPages: 260,
    currentPages: 240,
    coverUrl: '/images/covers/renewable.png',
    authorName: 'Dr. Sunita Patel',
    createdAt: new Date('2026-03-20T00:00:00Z')
  }
];

export async function GET(request: NextRequest) {
  // Rate limiting check: 120 requests/min per IP
  const rateLimitResult = checkRateLimit(request, { limit: 120, windowMs: 60000 });
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Too many search requests. Please slow down.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimitResult.resetInSeconds),
          'X-RateLimit-Limit': String(rateLimitResult.limit),
          'X-RateLimit-Remaining': '0'
        }
      }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const rawParams = {
    q: searchParams.get('q') || '',
    lang: searchParams.get('lang') || 'all',
    bookType: searchParams.get('bookType') || 'all',
    status: searchParams.get('status') || 'published',
    theme: searchParams.get('theme') || undefined,
    minPages: searchParams.get('minPages') ? Number(searchParams.get('minPages')) : undefined,
    maxPages: searchParams.get('maxPages') ? Number(searchParams.get('maxPages')) : undefined,
    sortBy: searchParams.get('sortBy') || 'relevance',
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
    limit: searchParams.get('limit') ? Number(searchParams.get('limit')) : 20,
  };

  const parsed = SearchQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid search parameters', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const query = parsed.data;
  const searchResponse = searchBooksInMemory(sampleCatalog, query);

  return NextResponse.json(searchResponse, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      'X-Search-Latency-Ms': String(searchResponse.latencyMs),
      'X-Search-Total': String(searchResponse.total)
    }
  });
}
