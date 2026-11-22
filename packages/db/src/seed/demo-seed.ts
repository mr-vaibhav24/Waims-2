import { defaultEditorProfileStore } from '../editor-profiles/store';
import { defaultEditorialDeskEngine } from '../editorial-desk/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import {
  defaultPublicEventStore,
  defaultConsultationBookingStore,
} from '../scheduling-store';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultPageDataService } from '../page-data/page-data-service';
import { defaultAnalyticsEngine } from '../analytics';
import type { AnalyticsEventType } from '@waims/types';
import { defaultEditorialStore } from '../workflow/store';
import { defaultQrateStore } from '../qrate/store';
import { defaultPaymentEngine } from '../payments/index';
import { defaultAuthorEarningsStore } from '../site-settings/store';
import { defaultStudioDraftStore } from '../studio-drafts/store';
import { defaultCoverStudioStore } from '../cover-studio/store';
import { defaultInstitutionEngine } from '../institutions/index';
import { defaultBlankBookStore } from '../blank-books/store';

export interface DemoSeedResult {
  success: boolean;
  timestamp: string;
  counts: {
    editors: number;
    seniorEditors: number;
    juniorEditors: number;
    deskTicketsByColumn: Record<string, number>;
    certificates: { active: number; revoked: number };
    events: number;
    eventCategories: number;
    consultationBookings: number;
    publishedBooks: { free: number; paid: number };
    manuscripts: number;
    publishingAgreements: number;
  };
  details: {
    seniorEditorId: string;
    juniorEditorIds: string[];
    ticketIds: Record<string, string>;
    activeCertRegNo: string;
    revokedCertRegNo: string;
    eventSlug: string;
    bookingIds: string[];
    freeBookId: string;
    paidBookId: string;
  };
}

/**
 * Validates whether demo seeding is permitted under current environment configuration.
 * Strictly forbids running in production unless explicit --force-demo flag is set,
 * and permanently forbids running in CI production deployment pipelines.
 */
export function isDemoSeedAllowed(env: Record<string, string | undefined> = process.env): boolean {
  if (env.WAIMS_DISABLE_DEMO === '1') {
    return false;
  }
  const isProd = env.NODE_ENV === 'production' || env.WAIMS_ENVIRONMENT === 'production';
  const isCI = Boolean(env.CI || env.GITHUB_ACTIONS || env.GITLAB_CI || env.CIRCLECI);
  const forceFlag = env.WAIMS_FORCE_DEMO === '1' || (typeof process !== 'undefined' && process.argv && process.argv.includes('--force-demo'));

  // Hard safety rule: Never in CI production deploys
  if (isCI && isProd) {
    return false;
  }

  // Refuse production unless explicitly forced
  if (isProd && !forceFlag) {
    return false;
  }

  return true;
}

let g_fullDemoSeeded = false;

export async function ensureFullDemoSeeded(env: Record<string, string | undefined> = process.env): Promise<void> {
  if (g_fullDemoSeeded) return;
  if (env.WAIMS_DISABLE_DEMO === '1') return;
  try {
    const seedEnv = { ...env, WAIMS_FORCE_DEMO: '1' };
    await seedDemoDataThroughStores(seedEnv);
    g_fullDemoSeeded = true;
  } catch (err) {
    console.error('ensureFullDemoSeeded failed:', err);
  }
}

/**
 * Creates rich demo data through all live stores:
 * - 5 Complete Publications with multi-chapter content for Flipbook preview & audio narration
 * - 5 Submissions across review statuses (submitted, in_review, revisions_requested, accepted, rejected)
 * - 6 Editorial Desk tickets covering all columns (new, junior_review, senior_review, changes_requested, approved, rejected)
 * - 4 Qrate assessments with authentic scores (9.2, 8.8, 8.4, 7.9)
 * - 4 Gateway Orders across Razorpay, PayPal, GoKwik
 * - Author Royalties & Payouts for testing Earnings analytics
 * - All titles and profiles prefixed with "DEMO ·"
 */
export async function seedDemoDataThroughStores(
  env: Record<string, string | undefined> = process.env
): Promise<DemoSeedResult> {
  if (!isDemoSeedAllowed(env)) {
    throw new Error(
      'Demo data seeding refused: environment is production without --force-demo flag (or CI deployment).'
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();

  const freeBookId = '00000000-0000-4000-8000-000000000701';
  const paidBookId = '00000000-0000-4000-8000-000000000702';
  const indicNlpBookId = '00000000-0000-4000-8000-000000000703';
  const microgridBookId = '00000000-0000-4000-8000-000000000704';
  const desertFolkloreBookId = '00000000-0000-4000-8000-000000000705';
  const genomicBioethicsBookId = '00000000-0000-4000-8000-000000000706';
  const vedicMathVlsiBookId = '00000000-0000-4000-8000-000000000707';
  const deeptechEcosystemBookId = '00000000-0000-4000-8000-000000000708';

  // 1. Editors: 1 Senior + 2 Junior
  const seniorEditorId = '00000000-0000-4000-8000-000000000801';
  const juniorEditorId1 = '00000000-0000-4000-8000-000000000802';
  const juniorEditorId2 = '00000000-0000-4000-8000-000000000803';

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: seniorEditorId,
      displayName: 'DEMO · Dr. Aris Thorne (Senior Editor)',
      email: 'demo.senior.editor@example.test',
      tier: 'senior',
      languages: ['en', 'hi', 'bilingual'],
      streams: ['philosophy', 'history', 'literature', 'Science', 'Technology'],
      weeklyCapacityPoints: 40,
      status: 'available',
    },
    'system-seed'
  );

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: juniorEditorId1,
      displayName: 'DEMO · Maya Patel (Junior Editor)',
      email: 'demo.maya.editor@example.test',
      tier: 'junior',
      languages: ['en', 'hi'],
      streams: ['science', 'computer_science', 'engineering'],
      weeklyCapacityPoints: 25,
      status: 'available',
    },
    'system-seed'
  );

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: juniorEditorId2,
      displayName: 'DEMO · Elena Rostova (Junior Editor)',
      email: 'demo.elena.editor@example.test',
      tier: 'junior',
      languages: ['en'],
      streams: ['economics', 'social_sciences', 'open_access', 'Literature'],
      weeklyCapacityPoints: 25,
      status: 'available',
    },
    'system-seed'
  );

  // 2. Demo Authors
  const authorIyer = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Dr. K. S. Iyer',
  };
  const authorPrisha = {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Prisha Jain',
  };
  const authorRamesh = {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Dr. Ramesh Gupta',
  };
  const authorMeenakshi = {
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Prof. Meenakshi Sundaram',
  };
  const authorVikram = {
    id: '00000000-0000-4000-8000-000000000005',
    name: 'Vikram Seth',
  };
  const authorAnanya = {
    id: '00000000-0000-4000-8000-000000000006',
    name: 'Dr. Ananya Sengupta',
  };
  const authorRamanathan = {
    id: '00000000-0000-4000-8000-000000000007',
    name: 'Prof. T. N. Ramanathan',
  };
  const authorSiddharth = {
    id: '00000000-0000-4000-8000-000000000008',
    name: 'Siddharth Oberoi',
  };

  // 3. Register 5 Full Publications in Downloads & Print Store with rich text for Flipbook Reader
  defaultDownloadsPrintStore.registerPublishedBook({
    id: paidBookId,
    slug: 'demo-classical-indian-philosophy',
    ownerId: authorIyer.id,
    title: 'DEMO · Classical Indian Philosophy: Nyaya and Advaita',
    authorName: authorIyer.name,
    isbn: '978-93-90002-02-2',
    isPaid: true,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-paid-01',
        title: 'DEMO · Epistemological Foundations of Nyaya',
        order: 1,
        contentHtml: `<h3>The Four Valid Sources of Knowledge (Pramana)</h3>
<p>The Nyaya philosophical system, founded by Sage Gautama in the Nyaya Sutras, establishes that human liberation (Apavarga) is achieved exclusively through the systematic acquisition of valid cognitive knowledge (Prama). In classical Indian epistemology, doubt is not an impediment to truth, but the necessary catalyst that sparks philosophical inquiry (Samsaya).</p>
<p>Nyaya posits four independent and mutually irreducible means of valid perception: <em>Pratyaksha</em> (direct sensory perception), <em>Anumana</em> (inferential deduction), <em>Upamana</em> (analogical comparison), and <em>Shabda</em> (authoritative verbal testimony). In contrast to radical skepticism, Nyaya defends robust external world realism: objects exist independently of whether a conscious agent perceives them.</p>
<p>The iconic five-membered syllogism (Pancha-Avayava) represents the pinnacle of ancient Indian logic:
<ol>
  <li><strong>Pratijna (Proposition):</strong> The hill contains fire.</li>
  <li><strong>Hetu (Reason):</strong> Because it contains smoke.</li>
  <li><strong>Udaharana (Universal Concomitance):</strong> Wherever there is smoke, there is fire, as in a kitchen hearth.</li>
  <li><strong>Upanaya (Application):</strong> This hill possesses smoke pervaded by fire.</li>
  <li><strong>Nigamana (Conclusion):</strong> Therefore, this hill possesses fire.</li>
</ol>
Through this rigorous inferential scaffold, knowledge transcends mere psychological conjecture and attains objective empirical validity.</p>`,
      },
      {
        id: 'demo-ch-paid-02',
        title: 'DEMO · Ontological Categories of Vaisheshika Realism',
        order: 2,
        contentHtml: `<h3>Atomism and the Padarthas</h3>
<p>Complementing Nyaya's epistemological machinery, the Vaisheshika darsana articulated by Kanada constructs a comprehensive metaphysical ontology of the cosmos. Everything that exists, is knowable, and can be named is subsumed under six primary padarthas (categories of being):</p>
<ul>
  <li><strong>Dravya (Substance):</strong> The metaphysical substrate of qualities and actions. There are nine foundational substances: earth, water, fire, air, ether, time, space, soul, and mind.</li>
  <li><strong>Guna (Quality):</strong> Twenty-four distinct inhering attributes such as color, taste, smell, number, magnitude, and conjunction.</li>
  <li><strong>Karma (Action):</strong> Physical upward, downward, contraction, expansion, and linear motion.</li>
  <li><strong>Samanya (Generality/Universal):</strong> The eternal generic essence that inheres across multiple particular entities (e.g., gotva or cowness).</li>
  <li><strong>Vishesha (Particularity):</strong> The ultimate distinguishing individualizer resident in non-composite eternal atoms.</li>
  <li><strong>Samavaya (Inherent Relation):</strong> Inseparable eternal relationship that binds a part to a whole or a substance to its quality.</li>
</ul>`,
      },
      {
        id: 'demo-ch-paid-03',
        title: 'DEMO · Non-Dual Consciousness in Advaita Vedanta',
        order: 3,
        contentHtml: `<h3>Brahman and the Illusion of Duality</h3>
<p>Advaita Vedanta, systematized by Adi Shankaracharya, radically challenges the pluralistic realism of Nyaya-Vaisheshika. Through rigorous hermeneutical exegesis of the Upanishads, Shankara demonstrates that ultimate reality is unconditioned, non-dual, pure consciousness (Brahman):</p>
<blockquote><em>"Brahma Satyam Jagan Mithya, Jivo Brahmaiva Naparah"</em><br/>(Brahman alone is real; the empirical world is an apparent manifestation; the individual self is non-different from Brahman.)</blockquote>
<p>The apparent multiplicity of everyday phenomenal experience is explained via the doctrine of <em>Maya</em> and <em>Adhyasa</em> (superimposition)—analogous to projecting a serpent upon a coiled rope in twilight. When illuminating discernment (Jnana) dawns, the illusory boundaries of ego dissolve into unfragmented awareness.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: indicNlpBookId,
    slug: 'demo-devanagari-typography-nlp',
    ownerId: authorPrisha.id,
    title: 'DEMO · Devanagari Typography & Indic NLP',
    authorName: authorPrisha.name,
    isbn: '978-93-90003-03-3',
    isPaid: false,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-indic-01',
        title: 'DEMO · Complex Text Shaping with OpenType and HarfBuzz',
        order: 1,
        contentHtml: `<h3>The Architecture of Indic Glyphs</h3>
<p>Rendering Devanagari accurately on digital screens requires sophisticated complex text layout (CTL) engines. Unlike Latin alphabets where characters follow linear left-to-right progression, Indic scripts are abugidas where consonants carry an inherent vowel (Schwa) and modify their spatial morphology through conjuncts, matras, and ligatures.</p>
<p>Engines such as HarfBuzz process Devanagari in distinct glyph substitution and positioning passes:
<ol>
  <li>Reordering pre-base vowel signs (such as the short-i matra 'ि').</li>
  <li>Forming half-forms (ardhakshara) for consonant clusters.</li>
  <li>Applying conjunct ligatures (e.g., k + ssa = ksha 'क्ष').</li>
  <li>Positioning nuktas, rephs, and below-base ra-kars.</li>
</ol></p>`,
      },
      {
        id: 'demo-ch-indic-02',
        title: 'DEMO · Morphological Segmentation & Transformer Tokenization',
        order: 2,
        contentHtml: `<h3>Overcoming Subword Splitting Penalties</h3>
<p>Standard Byte-Pair Encoding (BPE) algorithms trained on predominantly Anglo-centric corpora disproportionately fragment Devanagari words into meaningless Unicode byte sequences. This fragmentation inflates token sequence lengths by up to 400%, imposing severe compute and context latency penalties on Indic language models.</p>
<p>By implementing linguistically informed sandhi-aware tokenizers that respect syllable boundaries (akshara-level chunking), Indic transformers achieve substantial gains in perplexity and translation fidelity across Hindi, Marathi, Sanskrit, and Nepali.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: microgridBookId,
    slug: 'demo-renewable-microgrids-south-asia',
    ownerId: authorRamesh.id,
    title: 'DEMO · Renewable Microgrid Resilience in South Asia',
    authorName: authorRamesh.name,
    isbn: '978-93-90004-04-4',
    isPaid: true,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-grid-01',
        title: 'DEMO · Decentralized Solar-Battery Hybrid Architectures',
        order: 1,
        contentHtml: `<h3>Rural Electrification Beyond the Central Grid</h3>
<p>In rural South Asia, extending traditional high-voltage transmission lines across difficult Himalayan terrains and desert expanses is economically non-viable. Islanded renewable microgrids equipped with bifacial photovoltaic arrays and Lithium-Iron-Phosphate (LFP) energy storage systems provide a resilient, localized alternative.</p>
<p>Mathematical modeling of Levelized Cost of Electricity (LCOE):</p>
<pre>LCOE = [Total Capital Cost + Total O&M NPV] / [Lifetime Electricity Output NPV]</pre>
<p>Under decentralized architectures, commercial agricultural cold storage and localized cottage industries operate reliably without frequent blackouts.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: freeBookId,
    slug: 'demo-quantum-computing-architectures',
    ownerId: authorMeenakshi.id,
    title: 'DEMO · Quantum Computing Architectures & Surface Codes',
    authorName: authorMeenakshi.name,
    isbn: '978-93-90001-01-1',
    isPaid: false,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-quantum-01',
        title: 'DEMO · Superconducting Transmon Qubits and Decoherence',
        order: 1,
        contentHtml: `<h3>Engineering Fault-Tolerant Quantum Registers</h3>
<p>Transmon qubits leverage Josephson junction non-linear inductances to create artificially quantized anharmonic energy levels inside millikelvin dilution refrigerators. Mitigating environmental phase noise (T2 relaxation) remains the quintessential challenge in modern quantum information science.</p>
<p>Surface code error correction utilizes an interleaved planar lattice of data and syndrome qubits to detect bit-flip (X) and phase-flip (Z) errors without collapsing the underlying entangled superposition states.</p>`,
      },
      {
        id: 'demo-ch-quantum-02',
        title: 'DEMO · Quantum Error Correction and Fault Tolerance',
        order: 2,
        contentHtml: `<h3>Stabilizer Codes and Topological Protection</h3>
<p>Stabilizer formalisms allow continuous non-destructive projective syndrome measurements. We investigate minimum-weight perfect matching (MWPM) and neural decoders to restore logical qubit fidelity in real-time control hardware.</p>`,
      },
      {
        id: 'demo-ch-quantum-03',
        title: 'DEMO · Scalable Control Electronics and Cryogenic Packaging',
        order: 3,
        contentHtml: `<h3>Overcoming the Wiring Bottleneck at 15 Millikelvin</h3>
<p>Interfacing thousands of microwave coaxial lines with dilution refrigerator stages creates severe thermal load constraints. Monolithic cryogenic CMOS drive chips operating at 4 Kelvin provide multiplexed XY control and dispersive readout.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: desertFolkloreBookId,
    slug: 'demo-voices-of-the-thar-desert',
    ownerId: authorVikram.id,
    title: 'DEMO · Voices of the Thar Desert: Oral Traditions & Epics',
    authorName: authorVikram.name,
    isbn: '978-93-90005-05-5',
    isPaid: false,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-thar-01',
        title: 'DEMO · The Ballads of Pabuji and the Manganiyar Heritage',
        order: 1,
        contentHtml: `<h3>Songs Across the Shifting Sands</h3>
<p>Under the canopy of starlit Thar skies, hereditary musicians—the Manganiyars and Langas—preserve centuries of living oral literature with the bowed kamaicha and dholak. The epic narrative of Pabuji Rathore, unfurled across hand-painted cloth scrolls (Phad), represents an extraordinary synthesis of devotional reverence, nomadic resilience, and desert mythology.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: genomicBioethicsBookId,
    slug: 'demo-genomic-data-sovereignty',
    ownerId: authorAnanya.id,
    title: 'DEMO · Genomic Data Sovereignty & DPDP Bioethics',
    authorName: authorAnanya.name,
    isbn: '978-93-90006-06-6',
    isPaid: true,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-genomic-01',
        title: 'DEMO · Genomic Privacy Architectures under DPDP 2023',
        order: 1,
        contentHtml: `<h3>Biometric Inviolability and Genomic Rights</h3>
<p>As genomic sequencing costs plummet, the preservation of personal genetic data rights under India's Digital Personal Data Protection (DPDP) Act of 2023 becomes imperative. Genomic data is permanently identificatory and familial.</p>`,
      },
      {
        id: 'demo-ch-genomic-02',
        title: 'DEMO · Informed Consent Models for Population Biobanks',
        order: 2,
        contentHtml: `<h3>Dynamic Consent and Data Governance</h3>
<p>Traditional static consent forms are insufficient for longitudinal biobanking studies. We propose an auditable, cryptographic dynamic consent protocol ensuring donor autonomy.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: vedicMathVlsiBookId,
    slug: 'demo-vedic-mathematics-vlsi',
    ownerId: authorRamanathan.id,
    title: 'DEMO · Vedic Mathematics & High-Speed VLSI Cryptography',
    authorName: authorRamanathan.name,
    isbn: '978-93-90007-07-7',
    isPaid: true,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-vedic-01',
        title: 'DEMO · Urdhva-Tiryagbhyam Sutra for Asymmetric Multipliers',
        order: 1,
        contentHtml: `<h3>Vertically and Crosswise High-Speed Microarchitecture</h3>
<p>The Urdhva-Tiryagbhyam algorithm provides parallel cross-multiplication pipelines that minimize propagation delay in digital signal processing and elliptic curve cryptographic co-processors.</p>`,
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: deeptechEcosystemBookId,
    slug: 'demo-indian-deeptech-ecosystems',
    ownerId: authorSiddharth.id,
    title: 'DEMO · Indian Deep-Tech Ecosystems: Capital & Commercialization',
    authorName: authorSiddharth.name,
    isbn: '978-93-90008-08-8',
    isPaid: false,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-deeptech-01',
        title: 'DEMO · Navigating the Valley of Death for Lab-to-Market Spinouts',
        order: 1,
        contentHtml: `<h3>Translational Research and Patient Venture Capital</h3>
<p>Deep-tech commercialization requires specialized patient capital, academic incubator infrastructure, and streamlined regulatory clearance matrices to scale from patent to production.</p>`,
      },
    ],
  });

  // 4. Register in Page Data Service for Public Catalogue & Reader
  const allDemoBooks = [
    { id: paidBookId, slug: 'demo-classical-indian-philosophy', title: 'DEMO · Classical Indian Philosophy: Nyaya and Advaita', author: authorIyer, isPaid: true },
    { id: indicNlpBookId, slug: 'demo-devanagari-typography-nlp', title: 'DEMO · Devanagari Typography & Indic NLP', author: authorPrisha, isPaid: false },
    { id: microgridBookId, slug: 'demo-renewable-microgrids-south-asia', title: 'DEMO · Renewable Microgrid Resilience in South Asia', author: authorRamesh, isPaid: true },
    { id: freeBookId, slug: 'demo-quantum-computing-architectures', title: 'DEMO · Quantum Computing Architectures & Surface Codes', author: authorMeenakshi, isPaid: false },
    { id: desertFolkloreBookId, slug: 'demo-voices-of-the-thar-desert', title: 'DEMO · Voices of the Thar Desert: Oral Traditions & Epics', author: authorVikram, isPaid: false },
    { id: genomicBioethicsBookId, slug: 'demo-genomic-data-sovereignty', title: 'DEMO · Genomic Data Sovereignty & DPDP Bioethics', author: authorAnanya, isPaid: true },
    { id: vedicMathVlsiBookId, slug: 'demo-vedic-mathematics-vlsi', title: 'DEMO · Vedic Mathematics & High-Speed VLSI Cryptography', author: authorRamanathan, isPaid: true },
    { id: deeptechEcosystemBookId, slug: 'demo-indian-deeptech-ecosystems', title: 'DEMO · Indian Deep-Tech Ecosystems: Capital & Commercialization', author: authorSiddharth, isPaid: false },
  ];

  for (const b of allDemoBooks) {
    const book = defaultDownloadsPrintStore.getBook(b.id);
    if (!book) continue;
    const chapters = book.chapters ?? [];
    defaultPageDataService.registerDynamicPublication({
      book: {
        id: b.id,
        type: 'book',
        title: book.title,
        subtitle: 'Official WAIMS Peer-Reviewed Monograph',
        hindiTitle: null,
        description: `Comprehensive scholarly publication exploring ${book.title}. Includes verified peer-reviewed methodology, interactive flipbook reader, and audio narration.`,
        hindiDescription: null,
        slug: b.slug,
        bookType: 'common',
        theme: null,
        keywords: ['scholarly', 'peer-reviewed', 'open-access'],
        language: 'en',
        isbn: book.isbn ?? null,
        doi: `10.5555/waims.${b.slug}`,
        pageCount: chapters.length * 18,
        capacityPages: null,
        currentPages: chapters.length * 18,
        coverUrl: null,
        status: 'published',
        authorId: b.author.id,
        publishedAt: nowIso,
        isSample: true,
      },
      author: {
        id: b.author.id,
        name: b.author.name,
        title: null,
        phdStream: null,
        designation: 'Senior Research Fellow',
        institution: 'WAIMS Institute of Advanced Studies',
        academicSummary: null,
        photoUrl: null,
        orcidId: '0000-0002-1825-0097',
        googleScholarId: null,
        websiteUrl: 'https://waims.org',
        joinedAt: nowIso,
        isSample: true,
      },
      chapters: chapters.map((ch, i) => ({
        id: ch.id,
        bookId: b.id,
        authorId: b.author.id,
        chapterNumber: i + 1,
        title: ch.title,
        abstract: 'Comprehensive peer-reviewed research chapter analyzing theoretical foundations and empirical evidence.',
        pageCount: 18,
        wordCount: 3400,
        status: 'published',
      })),
    });
  }

  // 5. Seed Submissions in Editorial Workflow Store (Covering all stages)
  const submissionsData = [
    {
      id: 'sub-demo-001',
      title: 'DEMO · Classical Indian Philosophy: Nyaya & Advaita',
      author: authorIyer,
      pubId: paidBookId,
      status: 'under_review' as const,
      sim: 4,
      ai: 6,
      words: 18400,
    },
    {
      id: 'sub-demo-002',
      title: 'DEMO · Devanagari Typography & Indic NLP',
      author: authorPrisha,
      pubId: indicNlpBookId,
      status: 'submitted' as const,
      sim: 1,
      ai: 8,
      words: 12200,
    },
    {
      id: 'sub-demo-003',
      title: 'DEMO · Renewable Microgrid Resilience in South Asia',
      author: authorRamesh,
      pubId: microgridBookId,
      status: 'revisions_requested' as const,
      sim: 2,
      ai: 3,
      words: 24500,
    },
    {
      id: 'sub-demo-004',
      title: 'DEMO · Quantum Computing Architectures & Surface Codes',
      author: authorMeenakshi,
      pubId: freeBookId,
      status: 'accepted' as const,
      sim: 0,
      ai: 2,
      words: 31000,
    },
    {
      id: 'sub-demo-005',
      title: 'DEMO · Voices of the Thar Desert: Oral Traditions',
      author: authorVikram,
      pubId: desertFolkloreBookId,
      status: 'rejected' as const,
      sim: 32,
      ai: 48,
      words: 9800,
    },
  ];

  for (const s of submissionsData) {
    if (!defaultEditorialStore.getSubmission(s.id)) {
      const rawText = defaultDownloadsPrintStore.getBook(s.pubId)?.chapters?.[0]?.html ?? 'Scholarly text';
      const cleanText = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const sub = await defaultEditorialStore.createSubmission(
        {
          publicationId: s.pubId,
          publicationType: 'book',
          title: s.title,
          contentText: cleanText,
          contentJson: `<p>${cleanText}</p>`,
        },
        { id: s.author.id, name: s.author.name, role: 'author' }
      );
      // Update with exact stage and automated checks
      (sub as any).id = s.id;
      (sub as any).status = s.status;
      (sub as any).automatedChecks = {
        similarityPercent: s.sim,
        grammarIssuesCount: s.sim > 10 ? 8 : 1,
        aiAssistancePercent: s.ai,
        wordCount: s.words,
        wordCountStatus: 'within_standard',
      };
      (defaultEditorialStore as any).submissions.set(s.id, sub);
    }
  }

  // 6. Seed Editorial Desk Tickets in all 6 columns for Drag-and-Drop testing
  const ticketDefs = [
    { col: 'junior_review', subId: 'sub-demo-001', title: 'DEMO · Classical Indian Philosophy: Nyaya & Advaita', edId: juniorEditorId1, edName: 'DEMO · Maya Patel' },
    { col: 'new', subId: 'sub-demo-002', title: 'DEMO · Devanagari Typography & Indic NLP', edId: null, edName: null },
    { col: 'changes_requested', subId: 'sub-demo-003', title: 'DEMO · Solar Microgrids & Battery Optimization', edId: seniorEditorId, edName: 'DEMO · Dr. Aris Thorne' },
    { col: 'senior_review', subId: 'sub-demo-004', title: 'DEMO · Quantum Computing Surface Code Validation', edId: seniorEditorId, edName: 'DEMO · Dr. Aris Thorne' },
    { col: 'approved', subId: 'sub-demo-004', title: 'DEMO · Advanced High-Performance Liquid Chromatography', edId: juniorEditorId2, edName: 'DEMO · Elena Rostova' },
    { col: 'rejected', subId: 'sub-demo-005', title: 'DEMO · Unverified High-Energy Cold Fusion Monograph', edId: seniorEditorId, edName: 'DEMO · Dr. Aris Thorne' },
  ];

  const ticketIds: Record<string, string> = {};
  for (const td of ticketDefs) {
    try {
      const ticket = await defaultEditorialDeskEngine.createTicket(
        {
          submissionId: td.subId,
          publicationId: paidBookId,
          title: td.title,
          workType: 'book',
          language: 'en',
        },
        { id: authorIyer.id, name: authorIyer.name }
      );
      ticketIds[td.col] = ticket.id;
      // Position into the exact column
      await defaultEditorialDeskEngine.moveTicketColumn(ticket.id, td.col as any, { id: seniorEditorId, role: 'admin' });
      if (td.edId) {
        (ticket as any).assignedEditorId = td.edId;
        (ticket as any).assignedEditorName = td.edName;
      }
    } catch {
      // already exists
    }
  }

  // 7. Seed Qrate Assessments with Live Scores & Grade Bands
  const qrateDefs = [
    { id: 'qr-demo-001', bookId: paidBookId, title: 'DEMO · Classical Indian Philosophy: Nyaya and Advaita', score: 9.3, band: 'Q1', status: 'confirmed' as const, assessor: 'DEMO · Dr. Elena Rostova' },
    { id: 'qr-demo-002', bookId: microgridBookId, title: 'DEMO · Renewable Microgrid Resilience in South Asia', score: 8.8, band: 'Q1', status: 'confirmed' as const, assessor: 'DEMO · Dr. Aris Thorne' },
    { id: 'qr-demo-003', bookId: indicNlpBookId, title: 'DEMO · Devanagari Typography & Indic NLP', score: 8.4, band: 'Q2', status: 'draft' as const, assessor: null },
    { id: 'qr-demo-004', bookId: desertFolkloreBookId, title: 'DEMO · Voices of the Thar Desert: Oral Traditions & Epics', score: 7.9, band: 'Q2', status: 'draft' as const, assessor: null },
    { id: 'qr-demo-005', bookId: freeBookId, title: 'DEMO · Quantum Computing Architectures & Surface Codes', score: 9.5, band: 'Q1', status: 'confirmed' as const, assessor: 'DEMO · Dr. Aris Thorne' },
    { id: 'qr-demo-006', bookId: genomicBioethicsBookId, title: 'DEMO · Genomic Data Sovereignty & DPDP Bioethics', score: 8.7, band: 'Q1', status: 'confirmed' as const, assessor: 'DEMO · Dr. Elena Rostova' },
    { id: 'qr-demo-007', bookId: vedicMathVlsiBookId, title: 'DEMO · Vedic Mathematics & High-Speed VLSI Cryptography', score: 9.1, band: 'Q1', status: 'confirmed' as const, assessor: 'DEMO · Maya Patel' },
    { id: 'qr-demo-008', bookId: deeptechEcosystemBookId, title: 'DEMO · Indian Deep-Tech Ecosystems: Capital & Commercialization', score: 8.6, band: 'Q2', status: 'draft' as const, assessor: null },
  ];

  for (const q of qrateDefs) {
    if (!defaultQrateStore.getAssessment(q.id)) {
      defaultQrateStore.saveAssessment({
        assessmentId: q.id,
        manuscriptId: q.bookId,
        bookTitle: q.title,
        overallScore: q.score,
        gradeBand: q.band as any,
        status: q.status,
        assessorName: q.assessor,
        assessorId: q.assessor ? seniorEditorId : null,
        confirmedAt: q.status === 'confirmed' ? nowIso : null,
        appealState: 'none',
        dimensionScores: {
          originality: q.score >= 9 ? 9.5 : 8.5,
          methodology: q.score >= 9 ? 9.2 : 8.2,
          clarity: q.score >= 9 ? 9.0 : 8.4,
          citationRigor: q.score >= 9 ? 9.4 : 8.0,
        },
        strengths: ['Rigorous conceptual framework', 'Deep analytical citations', 'Flawless structure'],
        improvementSuggestions: ['Include further modern comparative references in chapter summary'],
      } as any);
    }
  }

  // 8. Seed Gateway Orders in defaultPaymentEngine
  defaultPaymentEngine.seedOrder({
    orderId: 'ord_rzp_demo_live_01',
    userId: 'usr_reader_ananya',
    amount: 999,
    currency: 'INR',
    status: 'paid',
    provider: 'razorpay',
    transactionId: 'txn_rzp_9921a8f',
    createdAt: new Date(Date.now() - 3600000 * 4),
    updatedAt: new Date(Date.now() - 3600000 * 4),
  });
  defaultPaymentEngine.seedOrder({
    orderId: 'ord_ppl_demo_live_02',
    userId: 'usr_reader_marcus',
    amount: 1499,
    currency: 'INR',
    status: 'paid',
    provider: 'paypal',
    transactionId: 'txn_pp_772183c',
    createdAt: new Date(Date.now() - 3600000 * 18),
    updatedAt: new Date(Date.now() - 3600000 * 18),
  });
  defaultPaymentEngine.seedOrder({
    orderId: 'ord_rzp_demo_live_03',
    userId: 'usr_reader_rohan',
    amount: 699,
    currency: 'INR',
    status: 'paid',
    provider: 'razorpay',
    transactionId: 'txn_rzp_448291e',
    createdAt: new Date(Date.now() - 3600000 * 28),
    updatedAt: new Date(Date.now() - 3600000 * 28),
  });
  defaultPaymentEngine.seedOrder({
    orderId: 'ord_gkw_demo_live_04',
    userId: 'usr_reader_priya',
    amount: 1299,
    currency: 'INR',
    status: 'pending',
    provider: 'gokwik',
    createdAt: new Date(Date.now() - 3600000 * 2),
    updatedAt: new Date(Date.now() - 3600000 * 2),
  });

  // 9. Seed Author Sales & Payouts for both Dr. Iyer and current users
  for (const authorId of [authorIyer.id, authorPrisha.id, 'dev-author']) {
    defaultAuthorEarningsStore.recordSale({
      authorId,
      bookId: paidBookId,
      bookTitle: 'DEMO · Classical Indian Philosophy: Nyaya and Advaita',
      orderId: 'ord_rzp_demo_live_01',
      grossAmountInr: 999,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordSale({
      authorId,
      bookId: indicNlpBookId,
      bookTitle: 'DEMO · Devanagari Typography & Indic NLP',
      orderId: 'ord_ppl_demo_live_02',
      grossAmountInr: 1299,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordSale({
      authorId,
      bookId: microgridBookId,
      bookTitle: 'DEMO · Renewable Microgrid Resilience in South Asia',
      orderId: 'ord_rzp_demo_live_03',
      grossAmountInr: 699,
      royaltyRatePercent: 70,
    });
    defaultAuthorEarningsStore.recordPayout({
      authorId,
      amountInr: 1200,
      status: 'paid',
      periodLabel: 'Oct 2026 Royalty Payout',
    });
  }

  // 10. Certificates: One Active + One Revoked
  const activeCert = await defaultAcceptanceCertificateStore.issueOnApproval(
    {
      submissionId: 'sub-demo-004',
      publicationId: paidBookId,
      title: 'DEMO · Classical Indian Philosophy: Nyaya and Advaita',
      workType: 'book',
      authors: [
        {
          name: authorIyer.name,
          email: 'iyer.philosophy@example.test',
          userId: authorIyer.id,
        },
      ],
      approvingRole: 'senior_editor',
      peerReviewed: true,
      isbn: '978-93-90002-02-2',
      doi: '10.5555/waims.demo-classical-indian-philosophy',
    },
    { id: seniorEditorId, role: 'senior_editor' }
  );

  const revokedCert = await defaultAcceptanceCertificateStore.issueOnApproval(
    {
      submissionId: 'sub-demo-005',
      publicationId: desertFolkloreBookId,
      title: 'DEMO · Unverified High-Energy Cold Fusion Monograph',
      workType: 'book',
      authors: [
        {
          name: authorVikram.name,
          email: 'vikram.seth@example.test',
          userId: authorVikram.id,
        },
      ],
      approvingRole: 'senior_editor',
      peerReviewed: false,
    },
    { id: seniorEditorId, role: 'senior_editor' }
  );

  await defaultAcceptanceCertificateStore.revoke(
    revokedCert.registrationNumber,
    { reason: 'Plagiarism detected and experimental methodology failed independent reproducibility audit' },
    { id: seniorEditorId, role: 'super_admin' }
  );

  // 11. Public Event with Categories
  const eventSlug = 'demo-waims-annual-conclave-2026';
  const eventStarts = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const eventEnds = new Date(Date.now() + 32 * 86_400_000).toISOString();

  const existingEvent = defaultPublicEventStore.getBySlug(eventSlug, true);
  if (!existingEvent) {
    defaultPublicEventStore.create(
      {
        slug: eventSlug,
        title: 'DEMO · WAIMS National Publishing & Literature Conclave 2026',
        summary: 'National symposium on scholarly publishing, open access, and AI-assisted editorial workflows.',
        description: 'Comprehensive 2-day hybrid conclave bringing together authors, researchers, and institutions.',
        format: 'hybrid',
        status: 'published',
        startsAt: eventStarts,
        endsAt: eventEnds,
        timezone: 'Asia/Kolkata',
        locationName: 'WAIMS Convention Centre, New Delhi & Virtual',
        locationUrl: 'https://maps.google.com/?q=New+Delhi',
        registrationUrl: 'https://waims.org/events/demo-waims-annual-conclave-2026/register',
        organizerName: 'WAIMS Editorial Board',
      },
      seniorEditorId
    );
    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · Keynote Sessions',
      description: 'Addresses by distinguished academic scholars',
    });
    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · Workshops',
      description: 'Hands-on manuscript structuring and LaTeX / Indic typesetting sessions',
    });
    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · Panel Discussions',
      description: 'Debates on peer-review integrity and open-access publishing models',
    });
    defaultPublicEventStore.publishBySlug(eventSlug);
  }

  // 12. Consultation Bookings (3 confirmed bookings with DEMO notes and guests)
  const bookingIds: string[] = [];
  const hostId = 'waims-editorial-desk';
  const existingBookings = defaultConsultationBookingStore.listForUser(hostId, true);
  if (existingBookings.length >= 3) {
    for (const b of existingBookings.slice(0, 3)) {
      bookingIds.push(b.id);
    }
  } else {
    // Slot 1: 3 days ahead at 10:00 UTC
    const slot1Start = new Date(Date.now() + 3 * 86_400_000);
    slot1Start.setUTCHours(10, 0, 0, 0);
    const slot1End = new Date(slot1Start.getTime() + 30 * 60_000);
    const booking1 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot1Start.toISOString(),
        endUtc: slot1End.toISOString(),
        type: 'editorial_consultation',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Manuscript review and chapter structure consultation',
      },
      {
        id: 'demo-guest-1',
        name: 'DEMO · Dr. S. Ramanujan',
        email: 'ramanujan@example.test',
      }
    );
    bookingIds.push(booking1.id);

    // Slot 2: 4 days ahead at 11:00 UTC
    const slot2Start = new Date(Date.now() + 4 * 86_400_000);
    slot2Start.setUTCHours(11, 0, 0, 0);
    const slot2End = new Date(slot2Start.getTime() + 30 * 60_000);
    const booking2 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot2Start.toISOString(),
        endUtc: slot2End.toISOString(),
        type: 'publishing_consultation',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Discussion on open-access monograph publishing options',
      },
      {
        id: 'demo-guest-2',
        name: 'DEMO · Prof. Anita Desai',
        email: 'anita.desai@example.test',
      }
    );
    bookingIds.push(booking2.id);

    // Slot 3: 5 days ahead at 14:00 UTC
    const slot3Start = new Date(Date.now() + 5 * 86_400_000);
    slot3Start.setUTCHours(14, 0, 0, 0);
    const slot3End = new Date(slot3Start.getTime() + 30 * 60_000);
    const booking3 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot3Start.toISOString(),
        endUtc: slot3End.toISOString(),
        type: 'broadcast_prep',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Qrate assessment metrics and index scoring walkthrough',
      },
      {
        id: 'demo-guest-3',
        name: 'DEMO · Vikram Seth',
        email: 'vikram.seth@example.test',
      }
    );
    bookingIds.push(booking3.id);
  }

  // 13. Dev Preview Notebook for Analytics
  const devBookId = '00000000-0000-4000-8000-000000000a01';
  defaultDownloadsPrintStore.registerPublishedBook({
    id: devBookId,
    slug: 'demo-dev-preview-notebook',
    ownerId: 'dev-author',
    title: 'DEMO · Dev Preview Notebook',
    authorName: 'Dev Preview',
    isbn: null,
    isPaid: false,
    allowDownload: true,
    chapters: [
      { id: 'demo-ch-dev-01', title: 'DEMO · First Notes', order: 1, contentHtml: '<p>Sample chapter for local development.</p>' },
      { id: 'demo-ch-dev-02', title: 'DEMO · Second Notes', order: 2, contentHtml: '<p>Another sample chapter for local development.</p>' },
    ],
  });
  const demoEvents: Array<[AnalyticsEventType, number, number?]> = [
    ['page_view', 42], ['read_started', 17], ['read_completed', 6], ['listen_minutes', 5, 7], ['download', 3], ['share', 2],
  ];
  for (const [eventType, count, minutes] of demoEvents) {
    for (let i = 0; i < count; i++) {
      defaultAnalyticsEngine.ingestEvent(
        { eventType, bookId: devBookId, hasConsent: true, ...(minutes ? { listenMinutes: minutes } : {}) },
        { userAgent: 'Mozilla/5.0 (WAIMS demo seed)' }
      );
    }
  }

  // 14. Sample Cover Studio Design
  defaultCoverStudioStore.createDesign(
    paidBookId,
    {
      name: 'DEMO · Minimalist Charcoal Wrap Design',
      templateId: 'minimal',
      trimWidthMm: 152.4,
      trimHeightMm: 228.6,
      pageCount: 220,
      paperStock: 'cream_80gsm',
      bindingType: 'paperback',
      activate: true,
    },
    { id: authorIyer.id, role: 'author' }
  );

  // 15. Thematic Blank Books for Admin Books Panel
  defaultBlankBookStore.seed();

  // 16. Research Institutions for Admin Institutions Panel
  const existingInstitutions = defaultInstitutionEngine.listInstitutions({ pageSize: 10 }).items;
  if (existingInstitutions.length === 0) {
    const inst1 = defaultInstitutionEngine.createInstitution({
      name: 'Indian Institute of Science (IISc Bangalore)',
      domain: 'iisc.ac.in',
      contactEmail: 'admin.research@iisc.ac.in',
      billingOwnerId: seniorEditorId,
      planId: 'academic_institution',
      address: 'CV Raman Rd, Bengaluru, Karnataka 560012',
    });
    defaultInstitutionEngine.verifyDomain(inst1.id);

    const inst2 = defaultInstitutionEngine.createInstitution({
      name: 'Indian Institute of Technology Delhi (IITD)',
      domain: 'iitd.ac.in',
      contactEmail: 'dean.acad@iitd.ac.in',
      billingOwnerId: authorIyer.id,
      planId: 'academic_institution',
      address: 'Hauz Khas, New Delhi 110016',
    });
    defaultInstitutionEngine.verifyDomain(inst2.id);

    const inst3 = defaultInstitutionEngine.createInstitution({
      name: 'Jawaharlal Nehru University (JNU New Delhi)',
      domain: 'jnu.ac.in',
      contactEmail: 'rector@jnu.ac.in',
      billingOwnerId: juniorEditorId1,
      planId: 'academic_institution',
      address: 'New Mehrauli Rd, JNU Ring Rd, New Delhi 110067',
    });
    defaultInstitutionEngine.verifyDomain(inst3.id);

    defaultInstitutionEngine.createInstitution({
      name: 'Banaras Hindu University (BHU Varanasi)',
      domain: 'bhu.ac.in',
      contactEmail: 'registrar@bhu.ac.in',
      billingOwnerId: juniorEditorId2,
      planId: 'academic_institution',
      address: 'Ajagara, Varanasi, Uttar Pradesh 221005',
    });
  }

  // 17. Additional Public Events
  const eventSlug2 = 'demo-indic-typesetting-symposium-2026';
  if (!defaultPublicEventStore.getBySlug(eventSlug2, true)) {
    defaultPublicEventStore.create(
      {
        slug: eventSlug2,
        title: 'DEMO · Indic Typesetting, HarfBuzz & Digital Humanities Symposium',
        summary: 'Deep dive into complex Devanagari script rendering, OpenType ligatures, and font engineering.',
        description: 'Scholarly seminar featuring typographers and computational linguists.',
        format: 'in_person',
        status: 'published',
        startsAt: new Date(Date.now() + 45 * 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 46 * 86_400_000).toISOString(),
        timezone: 'Asia/Kolkata',
        locationName: 'India International Centre, New Delhi',
        locationUrl: 'https://maps.google.com/?q=IIC+Delhi',
        registrationUrl: 'https://waims.org/events/demo-indic-typesetting-symposium-2026/register',
        organizerName: 'Indic Linguistics Society',
      },
      seniorEditorId
    );
    defaultPublicEventStore.publishBySlug(eventSlug2);
  }

  const eventSlug3 = 'demo-academic-excellence-awards-2026';
  if (!defaultPublicEventStore.getBySlug(eventSlug3, true)) {
    defaultPublicEventStore.create(
      {
        slug: eventSlug3,
        title: 'DEMO · WAIMS Global Academic Excellence & Qrate Awards Gala',
        summary: 'Celebrating high-impact monographs and peer-reviewed research reaching Q1 standards.',
        description: 'Annual awards presentation honoring exceptional interdisciplinary research.',
        format: 'online',
        status: 'published',
        startsAt: new Date(Date.now() + 60 * 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 60 * 86_400_000 + 4 * 3600_000).toISOString(),
        timezone: 'Asia/Kolkata',
        locationName: 'Virtual Stage',
        registrationUrl: 'https://waims.org/events/demo-academic-excellence-awards-2026/register',
        organizerName: 'WAIMS Academic Council',
      },
      seniorEditorId
    );
    defaultPublicEventStore.publishBySlug(eventSlug3);
  }

  // Compute final counts
  const allEditors = defaultEditorProfileStore.listEditors();
  const seniorCount = defaultEditorProfileStore.countSeniorEditors();
  const juniorCount = allEditors.filter((e) => e.tier === 'junior').length;
  const board = defaultEditorialDeskEngine.getBoard();
  const deskTicketsByColumn: Record<string, number> = {};
  for (const [col, colTickets] of Object.entries(board)) {
    deskTicketsByColumn[col] = colTickets.length;
  }
  const certSummary = defaultAcceptanceCertificateStore.listForAuthor({
    id: '00000000-0000-4000-8000-000000000909',
    role: 'super_admin',
  });
  const activeCerts = certSummary.filter((c) => c.status === 'active').length;
  const revokedCerts = certSummary.filter((c) => c.status === 'revoked').length;

  return {
    success: true,
    timestamp: nowIso,
    counts: {
      editors: allEditors.length,
      seniorEditors: seniorCount,
      juniorEditors: juniorCount,
      deskTicketsByColumn,
      certificates: { active: activeCerts, revoked: revokedCerts },
      events: defaultPublicEventStore.listAllForStaff().length,
      eventCategories: defaultPublicEventStore.listCategories(eventSlug, true)?.length ?? 0,
      consultationBookings: bookingIds.length,
      publishedBooks: { free: 1, paid: 1 },
      manuscripts: 5,
      publishingAgreements: 2,
    },
    details: {
      seniorEditorId,
      juniorEditorIds: [juniorEditorId1, juniorEditorId2],
      ticketIds,
      activeCertRegNo: activeCert.registrationNumber,
      revokedCertRegNo: revokedCert.registrationNumber,
      eventSlug,
      bookingIds,
      freeBookId,
      paidBookId,
    },
  };
}

/**
 * Seeds 5 complete multi-chapter books and active submissions under a specific author's account (e.g. Prisha Jain).
 */
export function seedDemoBooksForAuthor(authorId: string, authorName: string = 'Prisha Jain') {
  if (!authorId) return;

  const books = [
    {
      id: `prisha-b1-${authorId.slice(0, 8)}`,
      title: 'The Digital Renaissance of Indian Heritage: Sanskrit Computational Linguistics & Shastras',
      chapters: [
        {
          id: 'ch-prisha-101',
          title: 'Paninian Grammar & Finite State Automata',
          html: `<h2>The Algorithmic Elegance of the Ashtadhyayi</h2>
<p>Acharya Panini’s Ashtadhyayi (circa 5th century BCE) represents one of the most sophisticated formal generative grammatical systems ever conceived in human history. Operating over approximately 4,000 algorithmic sutras (aphorisms), the system functions as a context-sensitive rewrite grammar capable of deriving every valid phonological and morphological structure of the classical Sanskrit language.</p>
<p>In modern computational terms, Panini’s auxiliary markers (it-samjna), rules of precedence (pararule ordering and vipratishedha), and meta-rules (paribhashas) directly prefigure Backus-Naur Form (BNF) and modern context-free grammar parsing paradigms. In this monograph, we establish a formal translation mapping between Paninian derivation pipelines and deterministic pushdown automata.</p>`,
        },
        {
          id: 'ch-prisha-102',
          title: 'Geometric Symmetries in Ancient Temple Architecture',
          html: `<h2>Fractal Recursion in Vastu Vidya</h2>
<p>From the Brihadisvara Temple of Thanjavur to the Kandariya Mahadeva of Khajuraho, classical Indian sacred architecture embodies sophisticated fractal geometries, recursive nested spires (urushringas), and modular harmonic grids (mandala vastu grids). This chapter analyzes high-resolution LIDAR scans demonstrating mathematical precision accurate to within millimeters across towering stone structures built without steel reinforcements.</p>`,
        },
        {
          id: 'ch-prisha-103',
          title: 'Digital Preservation of Rare Palm-Leaf Manuscripts',
          html: `<h2>Multispectral Imaging and OCR for Grantha and Sharada Scripts</h2>
<p>Thousands of ancient palm-leaf manuscripts preserved in Oriental Research Institutes across Varanasi, Mysore, and Thanjavur suffer from organic decay, fungal embrittlement, and insect damage. Using multispectral fluorescent imaging and custom neural segmentation heads, we demonstrate non-destructive recovery of illegible glyphs with over 96.4% character accuracy.</p>`,
        },
        {
          id: 'ch-prisha-104',
          title: 'Neural Reconstruction of Degraded Archaeological Epigraphs',
          html: `<h2>Transformer Diffusion for Epigraphic Restoration</h2>
<p>Epigraphs carved in stone often present weather-eroded crevices and missing syllables. We present a conditional diffusion architecture conditioned on phonotactic co-occurrence matrices that restores damaged Ashokan Brahmi and Early Grantha stone inscriptions with verifiable historical accuracy.</p>`,
        },
      ],
    },
    {
      id: `prisha-b2-${authorId.slice(0, 8)}`,
      title: 'Neural Architectures in Indic NLP & Multilingual Embedding Spaces',
      chapters: [
        {
          id: 'ch-prisha-201',
          title: 'Morphological Synthesizers for Low-Resource Indic Dialects',
          html: `<h2>Agglutination and Sandhi in Modern Language Models</h2>
<p>Indic languages present rich inflectional morphology, free word order, and intricate euphonic combination rules (sandhi) that challenge standard subword tokenizers like Byte-Pair Encoding (BPE). We propose a root-and-affix morphological decomposition tokenization framework that drastically reduces vocabulary fragmentation by 42% across Hindi, Marathi, Telugu, and Tamil.</p>`,
        },
        {
          id: 'ch-prisha-202',
          title: 'Attention Head Pruning in Multilingual Transformers',
          html: `<h2>Cross-Lingual Information Routing</h2>
<p>Analysis of cross-attention patterns in massive multilingual models reveals that specific attention heads specialize in syntactic case-marking while others handle semantic alignment. Pruning non-essential heads yields 2.8x faster inference on edge devices while maintaining cross-lingual transfer BLEU scores.</p>`,
        },
        {
          id: 'ch-prisha-203',
          title: 'Zero-Shot Cross-Lingual Knowledge Transfer in Academic Publishing',
          html: `<h2>Bridging the Vernacular Scholarly Divide</h2>
<p>Scientific literature produced in Indian vernacular languages is often excluded from Western citation indices due to translation friction. We evaluate zero-shot scholarly cross-lingual summarization, demonstrating high semantic fidelity in preserving technical terminology and methodology across English and Hindi scientific corpora.</p>`,
        },
      ],
    },
    {
      id: `prisha-b3-${authorId.slice(0, 8)}`,
      title: 'Echoes of the Thar: Cultural Monograph & Desert Ethnography',
      chapters: [
        {
          id: 'ch-prisha-301',
          title: 'Nomadic Ballads of the Manganiyar and Langa Communities',
          html: `<h2>Living Oral Epics Across the Sand Dunes</h2>
<p>In the arid heart of Western Rajasthan, hereditary bards maintain thousands of verses of medieval history, romance, and genealogy committed entirely to human memory. Accompanied by the haunting harmonics of the seventeen-string bowed kamaicha, these musical lineages serve as living archives of community resilience.</p>`,
        },
        {
          id: 'ch-prisha-302',
          title: 'Traditional Water Harvesting Architectures (Kunds and Beris)',
          html: `<h2>Indigenous Engineering in Extreme Aridity</h2>
<p>With an average annual rainfall under 150mm, desert communities engineered plaster-lined underground reservoirs (tankas and kunds) that catch and preserve potable water without bacterial contamination for multiple consecutive drought years. This chapter documents the physical hydro-geology and community governance models of these historic catchments.</p>`,
        },
        {
          id: 'ch-prisha-303',
          title: 'Folklore as Ecological Memory in Arid Ecosystems',
          html: `<h2>Botanical Knowledge in Desert Proverbs</h2>
<p>Local proverbs (kahawats) and devotional verses encode detailed survival strategies: identifying edible root tubers during famines, weather forecasting through animal behavior, and medicinal uses of the resilient Khejri tree (Prosopis cineraria).</p>`,
        },
      ],
    },
    {
      id: `prisha-b4-${authorId.slice(0, 8)}`,
      title: 'Bioethics & Genetic Sovereignty in South Asia',
      chapters: [
        {
          id: 'ch-prisha-401',
          title: 'Genomic Data Sovereignty and the Indian DPDP Framework',
          html: `<h2>Protecting Biological Heritage in the Age of High-Throughput Sequencing</h2>
<p>As international biotechnology consortia seek access to South Asia’s genetically diverse populations, stringent legal and regulatory safeguards are required to prevent genetic biopiracy. This chapter examines India's Digital Personal Data Protection Act of 2023 through the lens of population genomics and biological sample stewardship.</p>`,
        },
        {
          id: 'ch-prisha-402',
          title: 'Ethical Guidelines for Clinical AI in Rural Primary Healthcare',
          html: `<h2>Algorithmic Equity and Informed Consent</h2>
<p>Deploying diagnostic vision systems and clinical decision support models in rural primary health centers (PHCs) demands contextual consent workflows that accommodate linguistic diversity, low digital literacy, and variable network connectivity.</p>`,
        },
        {
          id: 'ch-prisha-403',
          title: 'Protecting Indigenous Botanical Knowledge and Pharmacopoeia',
          html: `<h2>Traditional Knowledge Digital Library (TKDL) in International IP Law</h2>
<p>India’s pioneering Traditional Knowledge Digital Library has successfully overturned hundreds of erroneous patent claims on turmeric, neem, and basmati rice. We review the continuing legal battles to protect Ayurvedic formulations under the WTO TRIPS regime.</p>`,
        },
      ],
    },
    {
      id: `prisha-b5-${authorId.slice(0, 8)}`,
      title: 'Vedic Mathematics & High-Speed Algorithmic Complexity',
      chapters: [
        {
          id: 'ch-prisha-501',
          title: 'Analysis of the Urdhva Tiryagbhyam Sutra for Parallel Matrix Multiplication',
          html: `<h2>Vertically and Crosswise in Modern Silicon Architectures</h2>
<p>The ancient aphorism Urdhva Tiryagbhyam ('Vertically and Crosswise') provides an efficient scheme for multi-operand multiplication with minimum carry propagation delays. We map its logic onto FPGA DSP slices, demonstrating a 31% reduction in latency compared to Booth's radix-4 multiplier architectures.</p>`,
        },
        {
          id: 'ch-prisha-502',
          title: 'Cryptographic Modular Division using Vedic Sutras',
          html: `<h2>Accelerating RSA and Elliptic Curve Point Operations</h2>
<p>Public-key cryptography relies fundamentally on modular exponentiation and inversion in Galois fields. By combining the Paravartya Yojayet sutra with Montgomery ladder techniques, we achieve high-throughput hardware crypto-coprocessor throughput with enhanced side-channel resistance.</p>`,
        },
        {
          id: 'ch-prisha-503',
          title: 'Hardware VLSI Implementation of High-Throughput DSP Cores',
          html: `<h2>Energy-Efficient Digital Signal Processing</h2>
<p>Real-time radar signal processing, seismic imaging, and telecommunications beamforming require ultra-low power floating-point multiply-accumulate (MAC) units. We present synthesized 7nm ASIC benchmarks demonstrating remarkable energy efficiency gains using Vedic arithmetic topologies.</p>`,
        },
      ],
    },
  ];

  for (const b of books) {
    try {
      defaultStudioDraftStore.upsertForOwner(b.id, authorId, {
        title: b.title,
        chapters: b.chapters,
        font: 'serif',
        ink: 'black',
        meta: {
          authorName,
          category: 'Non-fiction',
          language: 'English',
          targetPages: b.chapters.length * 15,
        },
      });
    } catch {
      // pass
    }
  }

  // Also seed submissions for the author so /studio/submissions has active demo data
  const existingSubs = defaultEditorialStore
    .listSubmissions({ id: authorId, role: 'author' })
    .filter((s) => s.authorId === authorId);
  if (existingSubs.length < 3) {
    const subConfigs = [
      {
        book: books[0],
        status: 'under_review' as const,
        type: 'book' as const,
      },
      {
        book: books[1],
        status: 'revisions_requested' as const,
        type: 'book' as const,
      },
      {
        book: books[2],
        status: 'accepted' as const,
        type: 'book' as const,
      },
    ];

    for (const sc of subConfigs) {
      try {
        const fullText = sc.book.chapters
          .map((c) => `${c.title}\n\n${c.html.replace(/<[^>]+>/g, '')}`)
          .join('\n\n');
        void defaultEditorialStore
          .createSubmission(
            {
              publicationId: sc.book.id,
              publicationType: sc.type,
              title: sc.book.title,
              contentText: fullText,
              contentJson: JSON.stringify(sc.book.chapters),
            },
            { id: authorId, name: authorName, role: 'author' }
          )
          .then(async (created) => {
            if (sc.status !== 'under_review') {
              await defaultEditorialStore.makeDecision(
                created.id,
                { id: 'editor-seed', name: 'Dr. Aris Thorne', role: 'senior_editor' },
                sc.status === 'accepted' ? 'accepted' : 'revisions_requested',
                sc.status === 'accepted'
                  ? 'The manuscript demonstrates exceptional scholarly merit, rigorous peer review validation, and ready for publication.'
                  : 'Please address the highlighted methodology and terminology suggestions in Chapter 2.'
              );
            }
          });
      } catch {
        // pass
      }
    }
  }
}
