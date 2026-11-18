import type { PublicQrateDimensionScore } from '@waims/types';

export interface SampleInstitutionSeed {
  id: string;
  name: string;
  slug: string;
  address: string;
  verified: boolean;
  isSample: true;
  joinedAt: string;
}

export interface SampleAuthorSeed {
  id: string;
  name: string;
  email: string;
  title: string;
  phdStream: string;
  designation: string;
  institution: string;
  academicSummary: string;
  photoUrl: null;
  orcidId: string | null;
  googleScholarId: string | null;
  websiteUrl: string | null;
  isSample: true;
  joinedAt: string;
}

export interface SampleBookSeed {
  id: string;
  type: 'book';
  title: string;
  subtitle: string | null;
  hindiTitle: string | null;
  description: string;
  hindiDescription: string | null;
  slug: string;
  bookType: 'common' | 'individual' | 'institutional';
  theme: string;
  keywords: string[];
  language: 'en' | 'hi' | 'bilingual';
  isbn: string | null;
  doi: string | null;
  pageCount: number;
  capacityPages: number;
  currentPages: number;
  coverUrl: null;
  status: 'published' | 'accepting_chapters';
  authorId: string;
  institutionId: string | null;
  isSample: true;
  publishedAt: string;
}

export interface SampleChapterSeed {
  id: string;
  bookId: string;
  authorId: string;
  chapterNumber: number;
  title: string;
  abstract: string;
  pageCount: number;
  wordCount: number;
  status: 'published';
  isSample: true;
}

export interface SampleQrateCardSeed {
  id: string;
  publicationId: string;
  status: 'confirmed';
  assessorId: string;
  confirmedAt: string;
  overallGrade: 'A+' | 'A' | 'B+';
  overallScore: number;
  dimensions: PublicQrateDimensionScore[];
  badgeUrl: string;
  verificationUrl: string;
  verifiedAt: string;
  isSample: true;
}

export interface DevSampleDataset {
  sampleDataActive: true;
  label: 'sample';
  institutions: SampleInstitutionSeed[];
  authors: SampleAuthorSeed[];
  publications: SampleBookSeed[];
  chapters: SampleChapterSeed[];
  qrateCards: SampleQrateCardSeed[];
}

/**
 * Strictly gates sample seed loading to local development or explicit staging opt-in.
 * Never enabled by default in production or test unless WAIMS_SEED_SAMPLE_DATA=1 (and not WAIMS_ENVIRONMENT=production).
 */
export function isSampleSeedEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.NODE_ENV === 'production' || env.WAIMS_ENVIRONMENT === 'production') {
    return false;
  }
  if (env.NODE_ENV === 'development') {
    return env.WAIMS_SEED_SAMPLE_DATA !== '0';
  }
  return env.WAIMS_SEED_SAMPLE_DATA === '1';
}

const SAMPLE_INSTITUTIONS: SampleInstitutionSeed[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Sample Institute of Applied Sciences [Sample]',
    slug: 'sample-institute-applied-sciences',
    address: 'Sample Campus Road, New Delhi 110001, India',
    verified: true,
    isSample: true,
    joinedAt: '2026-01-15T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Sample Centre for Hindi & Humanities [Sample]',
    slug: 'sample-centre-hindi-humanities',
    address: 'Sample Academic Enclave, Jaipur 302001, India',
    verified: true,
    isSample: true,
    joinedAt: '2026-02-10T00:00:00Z'
  }
];

const SAMPLE_AUTHORS: SampleAuthorSeed[] = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    name: 'Sample Author 1 — Aarav Kulkarni',
    email: 'sample-author-1@sample.waims.local',
    title: 'Professor',
    phdStream: 'Computer Science',
    designation: 'Sample Chair, AI Systems',
    institution: SAMPLE_INSTITUTIONS[0].name,
    academicSummary: 'Sample author profile focusing on bilingual NLP and academic publishing tools.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-01-20T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    name: 'Sample Author 2 — Meera Deshpande',
    email: 'sample-author-2@sample.waims.local',
    title: 'Associate Professor',
    phdStream: 'Environmental Engineering',
    designation: 'Sample Lead, Urban Water Systems',
    institution: SAMPLE_INSTITUTIONS[0].name,
    academicSummary: 'Sample author profile researching resilient water grids and low-carbon infrastructure.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-02-01T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    name: 'Sample Author 3 — Rajeshwari Tiwari',
    email: 'sample-author-3@sample.waims.local',
    title: 'Professor',
    phdStream: 'Hindi Literature',
    designation: 'Sample Dean, Indian Languages',
    institution: SAMPLE_INSTITUTIONS[1].name,
    academicSummary: 'Sample author profile dedicated to modern Hindi literary criticism and digital archives.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-02-14T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000104',
    name: 'Sample Author 4 — Vikramaditya Nair',
    email: 'sample-author-4@sample.waims.local',
    title: 'Senior Researcher',
    phdStream: 'Biomedical Sciences',
    designation: 'Sample Principal Investigator',
    institution: SAMPLE_INSTITUTIONS[0].name,
    academicSummary: 'Sample author profile studying low-cost diagnostic sensors for rural clinics.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-03-05T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000105',
    name: 'Sample Author 5 — Sunita Chakraborty',
    email: 'sample-author-5@sample.waims.local',
    title: 'Professor',
    phdStream: 'Agricultural Economics',
    designation: 'Sample Fellow, Climate Policy',
    institution: SAMPLE_INSTITUTIONS[1].name,
    academicSummary: 'Sample author profile exploring smallholder resilience and climate-smart agriculture.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-03-18T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000106',
    name: 'Sample Author 6 — Harishankar Joshi',
    email: 'sample-author-6@sample.waims.local',
    title: 'Assistant Professor',
    phdStream: 'Renewable Energy',
    designation: 'Sample Coordinator, Microgrids',
    institution: SAMPLE_INSTITUTIONS[0].name,
    academicSummary: 'Sample author profile researching hybrid solar-storage microgrids for campuses.',
    photoUrl: null,
    orcidId: null,
    googleScholarId: null,
    websiteUrl: null,
    isSample: true,
    joinedAt: '2026-04-02T00:00:00Z'
  }
];

const SAMPLE_BOOKS: SampleBookSeed[] = [
  // 6 Launched (published) sample books
  {
    id: '00000000-0000-4000-8000-000000000201',
    type: 'book',
    title: 'Sample: Bilingual AI Systems for Indian Languages',
    subtitle: 'Architecture, Evaluation & Open Benchmarks',
    hindiTitle: 'नमूना: भारतीय भाषाओं के लिए द्विभाषी एआई प्रणाली',
    description: 'Sample launched volume covering Devanagari tokenization, retrieval, and responsible deployment.',
    hindiDescription: 'देवनागरी और अंग्रेज़ी एआई मॉडल पर केंद्रित नमूना प्रकाशित पुस्तक।',
    slug: 'sample-bilingual-ai-systems',
    bookType: 'common',
    theme: 'Computer Science',
    keywords: ['AI', 'NLP', 'Devanagari', 'Sample'],
    language: 'bilingual',
    isbn: '978-93-00001-01-1',
    doi: '10.60142/sample.2026.201',
    pageCount: 210,
    capacityPages: 220,
    currentPages: 210,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[0].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-07-10T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000202',
    type: 'book',
    title: 'Sample: Resilient Urban Water Grids',
    subtitle: 'Smart Metering & Monsoon Recharge',
    hindiTitle: null,
    description: 'Sample launched volume examining municipal water reuse and stormwater engineering.',
    hindiDescription: null,
    slug: 'sample-resilient-urban-water-grids',
    bookType: 'institutional',
    theme: 'Environmental Engineering',
    keywords: ['Water', 'Sustainability', 'SDG6', 'Sample'],
    language: 'en',
    isbn: '978-93-00001-02-8',
    doi: '10.60142/sample.2026.202',
    pageCount: 196,
    capacityPages: 200,
    currentPages: 196,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[1].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-07-24T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000203',
    type: 'book',
    title: 'Sample: आधुनिक हिंदी साहित्य और डिजिटल अभिलेखागार',
    subtitle: 'समकालीन शोध संकलन',
    hindiTitle: 'आधुनिक हिंदी साहित्य और डिजिटल अभिलेखागार',
    description: 'Sample launched Hindi research anthology exploring digital humanities and literary preservation.',
    hindiDescription: 'डिजिटल मानविकी और आधुनिक हिंदी शोध पर केंद्रित नमूना संकलन।',
    slug: 'sample-adhunik-hindi-sahitya',
    bookType: 'common',
    theme: 'Humanities',
    keywords: ['Hindi', 'Literature', 'Archives', 'Sample'],
    language: 'hi',
    isbn: '978-93-00001-03-5',
    doi: '10.60142/sample.2026.203',
    pageCount: 184,
    capacityPages: 200,
    currentPages: 184,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[2].id,
    institutionId: SAMPLE_INSTITUTIONS[1].id,
    isSample: true,
    publishedAt: '2026-08-05T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000204',
    type: 'book',
    title: 'Sample: Point-of-Care Biosensors for Primary Health',
    subtitle: 'Clinical Validation & Low-Power Hardware',
    hindiTitle: null,
    description: 'Sample launched biomedical monograph on accessible diagnostics in rural healthcare.',
    hindiDescription: null,
    slug: 'sample-point-of-care-biosensors',
    bookType: 'individual',
    theme: 'Biomedical Sciences',
    keywords: ['Diagnostics', 'Sensors', 'Healthcare', 'Sample'],
    language: 'en',
    isbn: '978-93-00001-04-2',
    doi: '10.60142/sample.2026.204',
    pageCount: 168,
    capacityPages: 180,
    currentPages: 168,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[3].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-08-19T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000205',
    type: 'book',
    title: 'Sample: Climate-Smart Agriculture in Semi-Arid Regions',
    subtitle: 'Field Evidence & Policy Frameworks',
    hindiTitle: 'नमूना: अर्ध-शुष्क क्षेत्रों में जलवायु-अनुकूल कृषि',
    description: 'Sample launched bilingual compendium on soil moisture conservation and crop resilience.',
    hindiDescription: 'मृदा संरक्षण और टिकाऊ कृषि नीतियों का नमूना अध्ययन।',
    slug: 'sample-climate-smart-agriculture',
    bookType: 'common',
    theme: 'Agricultural Economics',
    keywords: ['Agriculture', 'Climate', 'Policy', 'Sample'],
    language: 'bilingual',
    isbn: '978-93-00001-05-9',
    doi: '10.60142/sample.2026.205',
    pageCount: 224,
    capacityPages: 240,
    currentPages: 224,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[4].id,
    institutionId: SAMPLE_INSTITUTIONS[1].id,
    isSample: true,
    publishedAt: '2026-09-02T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000206',
    type: 'book',
    title: 'Sample: Campus Solar Microgrids & Battery Storage',
    subtitle: 'Design Handbook for Indian Institutions',
    hindiTitle: null,
    description: 'Sample launched engineering guide for zero-net-energy university campuses.',
    hindiDescription: null,
    slug: 'sample-campus-solar-microgrids',
    bookType: 'institutional',
    theme: 'Renewable Energy',
    keywords: ['Solar', 'Microgrids', 'Energy', 'Sample'],
    language: 'en',
    isbn: '978-93-00001-06-6',
    doi: '10.60142/sample.2026.206',
    pageCount: 204,
    capacityPages: 220,
    currentPages: 204,
    coverUrl: null,
    status: 'published',
    authorId: SAMPLE_AUTHORS[5].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-09-18T00:00:00Z'
  },

  // 6 Open (accepting_chapters) sample blank books
  {
    id: '00000000-0000-4000-8000-000000000207',
    type: 'book',
    title: 'Sample: Trustworthy Generative AI in Education (Open Call)',
    subtitle: 'Accepting Peer-Reviewed Chapters — 2026 Volume',
    hindiTitle: null,
    description: 'Sample open blank book inviting chapters on classroom AI governance and assessment.',
    hindiDescription: null,
    slug: 'sample-trustworthy-genai-education',
    bookType: 'common',
    theme: 'Computer Science',
    keywords: ['AI', 'Education', 'Governance', 'Sample'],
    language: 'en',
    isbn: null,
    doi: null,
    pageCount: 95,
    capacityPages: 240,
    currentPages: 95,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[0].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-10-01T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000208',
    type: 'book',
    title: 'Sample: Circular Waste Management for Smart Cities (Open Call)',
    subtitle: 'Accepting Engineering & Policy Chapters',
    hindiTitle: null,
    description: 'Sample open blank book compiling municipal recycling and circular economy studies.',
    hindiDescription: null,
    slug: 'sample-circular-waste-management',
    bookType: 'common',
    theme: 'Environmental Engineering',
    keywords: ['Circular Economy', 'Waste', 'SDG12', 'Sample'],
    language: 'en',
    isbn: null,
    doi: null,
    pageCount: 110,
    capacityPages: 200,
    currentPages: 110,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[1].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-10-06T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000209',
    type: 'book',
    title: 'Sample: भारतीय ज्ञान परंपरा एवं समकालीन विज्ञान (Open Call)',
    subtitle: 'अध्याय आमंत्रित — 2026 संस्करण',
    hindiTitle: 'भारतीय ज्ञान परंपरा एवं समकालीन विज्ञान',
    description: 'Sample open Hindi anthology welcoming interdisciplinary chapters on Indian knowledge systems.',
    hindiDescription: 'भारतीय ज्ञान परंपरा पर केंद्रित नमूना खुला संकलन।',
    slug: 'sample-bharatiya-gyan-parampara',
    bookType: 'common',
    theme: 'Humanities',
    keywords: ['IKS', 'Hindi', 'Interdisciplinary', 'Sample'],
    language: 'hi',
    isbn: null,
    doi: null,
    pageCount: 72,
    capacityPages: 200,
    currentPages: 72,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[2].id,
    institutionId: SAMPLE_INSTITUTIONS[1].id,
    isSample: true,
    publishedAt: '2026-10-12T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000210',
    type: 'book',
    title: 'Sample: Telemedicine & Digital Public Health (Open Call)',
    subtitle: 'Accepting Clinical & Implementation Chapters',
    hindiTitle: null,
    description: 'Sample open blank book focusing on interoperable digital health standards and telemedicine.',
    hindiDescription: null,
    slug: 'sample-telemedicine-digital-health',
    bookType: 'common',
    theme: 'Biomedical Sciences',
    keywords: ['Telemedicine', 'Public Health', 'Sample'],
    language: 'en',
    isbn: null,
    doi: null,
    pageCount: 64,
    capacityPages: 220,
    currentPages: 64,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[3].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-10-19T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000211',
    type: 'book',
    title: 'Sample: Precision Irrigation & Agri-Tech IoT (Open Call)',
    subtitle: 'Bilingual Research Anthology',
    hindiTitle: 'नमूना: स्मार्ट सिंचाई और कृषि-तकनीक',
    description: 'Sample open bilingual volume inviting field trials on low-cost IoT irrigation networks.',
    hindiDescription: 'कृषि तकनीक और स्मार्ट सिंचाई पर नमूना खुला संकलन।',
    slug: 'sample-precision-irrigation-agritech',
    bookType: 'common',
    theme: 'Agricultural Economics',
    keywords: ['AgriTech', 'IoT', 'Water', 'Sample'],
    language: 'bilingual',
    isbn: null,
    doi: null,
    pageCount: 88,
    capacityPages: 200,
    currentPages: 88,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[4].id,
    institutionId: SAMPLE_INSTITUTIONS[1].id,
    isSample: true,
    publishedAt: '2026-10-25T00:00:00Z'
  },
  {
    id: '00000000-0000-4000-8000-000000000212',
    type: 'book',
    title: 'Sample: Green Hydrogen & Grid Storage Policy (Open Call)',
    subtitle: 'Accepting Technical & Regulatory Chapters',
    hindiTitle: null,
    description: 'Sample open volume covering electrolyzer efficiency, safety codes, and industrial corridors.',
    hindiDescription: null,
    slug: 'sample-green-hydrogen-grid-policy',
    bookType: 'institutional',
    theme: 'Renewable Energy',
    keywords: ['Hydrogen', 'Grid Storage', 'Energy', 'Sample'],
    language: 'en',
    isbn: null,
    doi: null,
    pageCount: 54,
    capacityPages: 240,
    currentPages: 54,
    coverUrl: null,
    status: 'accepting_chapters',
    authorId: SAMPLE_AUTHORS[5].id,
    institutionId: SAMPLE_INSTITUTIONS[0].id,
    isSample: true,
    publishedAt: '2026-11-02T00:00:00Z'
  }
];

const SAMPLE_CHAPTERS: SampleChapterSeed[] = SAMPLE_BOOKS.map((book, idx) => ({
  id: `00000000-0000-4000-8000-0000000003${String(idx + 1).padStart(2, '0')}`,
  bookId: book.id,
  authorId: book.authorId,
  chapterNumber: 1,
  title: `Chapter 1: Foundations — ${book.title.replace(/^Sample:\s*/, '')}`,
  abstract: `Sample introductory preview chapter for ${book.title}.`,
  pageCount: 24,
  wordCount: 5200,
  status: 'published',
  isSample: true
}));

const SAMPLE_QRATE_CARDS: SampleQrateCardSeed[] = SAMPLE_BOOKS.filter(
  (b) => b.status === 'published'
).map((book, idx) => {
  const scores = [92, 88, 86, 90, 85, 89];
  const grades: Array<'A+' | 'A' | 'B+'> = ['A+', 'A', 'A', 'A+', 'A', 'A'];
  const score = scores[idx] ?? 86;
  const grade = grades[idx] ?? 'A';
  const id = `00000000-0000-4000-8000-0000000004${String(idx + 1).padStart(2, '0')}`;
  return {
    id,
    publicationId: book.id,
    status: 'confirmed',
    assessorId: '00000000-0000-4000-8000-000000000901',
    confirmedAt: book.publishedAt,
    overallGrade: grade,
    overallScore: score,
    dimensions: [
      { dimension: 'research_depth', label: 'Research Depth', score, weight: 0.25 },
      { dimension: 'academic_rigor', label: 'Academic Rigor', score: score - 1, weight: 0.25 },
      { dimension: 'social_benefit', label: 'Social Benefit', score: score - 2, weight: 0.25 },
      { dimension: 'sdg_alignment', label: 'SDG Alignment', score: score - 3, weight: 0.25 }
    ],
    badgeUrl: `/badges/${book.slug}.svg`,
    verificationUrl: `/verify/${id}`,
    verifiedAt: book.publishedAt,
    isSample: true
  };
});

/**
 * Returns the complete dev/staging sample dataset ONLY when isSampleSeedEnabled(env) is true.
 * Returns null otherwise so sample data can never leak into production.
 */
export function getDevSampleDataset(
  env: Record<string, string | undefined> = process.env
): DevSampleDataset | null {
  if (!isSampleSeedEnabled(env)) {
    return null;
  }

  return structuredClone({
    sampleDataActive: true as const,
    label: 'sample' as const,
    institutions: SAMPLE_INSTITUTIONS,
    authors: SAMPLE_AUTHORS,
    publications: SAMPLE_BOOKS,
    chapters: SAMPLE_CHAPTERS,
    qrateCards: SAMPLE_QRATE_CARDS
  });
}
