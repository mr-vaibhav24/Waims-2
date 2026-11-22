/*
 * Service pages (public, SEO/AEO). Copy is factual about what the platform does; prices are not
 * invented: paid services link to pricing or a quote via the contact form.
 */
export interface Service {
  slug: string;
  name: string;
  tagline: string;
  summary: string; // answer-first paragraph (AEO)
  forWhom: string[];
  includes: { title: string; text: string }[];
  steps: string[];
  faq: { q: string; a: string }[];
  cta: { label: string; href: string };
}

export const SERVICES: Service[] = [
  {
    slug: 'raw-to-fine',
    name: 'Raw to Fine report finishing',
    tagline: 'Turn a rough report or thesis into a clean, publish-ready document.',
    summary: 'Raw to Fine is a finishing service for reports, theses and manuscripts. Editors fix structure, language, references and layout, then return a publish-ready file you can launch on WAIMS or use anywhere.',
    forWhom: ['Researchers and PhD scholars', 'Institutions publishing annual or project reports', 'Authors with a complete but unpolished draft'],
    includes: [
      { title: 'Structure and flow', text: 'Chapters, headings and argument order checked and tightened.' },
      { title: 'Language editing', text: 'Grammar, clarity and consistency, in English or Hindi.' },
      { title: 'References and citations', text: 'Formatting checked against your chosen style.' },
      { title: 'Layout and typesetting', text: 'Print and digital layouts from the WAIMS templates.' },
    ],
    steps: ['Share your draft and goals', 'Receive a scope and quote', 'Editors work in tracked rounds', 'Approve and receive final files'],
    faq: [
      { q: 'What files can I send?', a: 'Word documents, Google Docs exports, PDF or Markdown. Editable formats give the fastest turnaround.' },
      { q: 'Do you change my findings or arguments?', a: 'No. Editors improve clarity, structure and presentation; every change is tracked for your approval.' },
      { q: 'Can I publish the finished work on WAIMS?', a: 'Yes. Finished work can go straight into the publish flow with Qrate review.' },
    ],
    cta: { label: 'Request a quote', href: '/contact?topic=raw-to-fine' },
  },
  {
    slug: 'team-book',
    name: 'Team books (contribute a chapter)',
    tagline: 'Write one chapter. Publish together in a themed book.',
    summary: 'A team book is a themed, multi-author book that is open for chapters. You submit one chapter; it goes through editorial and Qrate review; accepted chapters are published together under one ISBN with every contributor credited.',
    forWhom: ['Students and early-career researchers', 'Faculty groups and departments', 'Practitioners with one strong idea to share'],
    includes: [
      { title: 'Open themes', text: 'Pick a book that is accepting chapters, with clear capacity and minimum Qrate.' },
      { title: 'Editorial review', text: 'Every chapter is reviewed and you see comments and the decision.' },
      { title: 'Shared launch', text: 'Accepted chapters launch together with a book page and certificates.' },
      { title: 'Author credit', text: 'Your name and profile appear on the book and your chapter.' },
    ],
    steps: ['Choose an open book', 'Write your chapter in the editor', 'Submit for review', 'Launch with the team'],
    faq: [
      { q: 'How many chapters can one book take?', a: 'Each book shows its page capacity and how full it is, so you know before you write.' },
      { q: 'Does payment affect acceptance?', a: 'No. Qrate and editorial decisions are independent of any payment.' },
      { q: 'Can I write in Hindi?', a: 'Yes, where the book accepts Hindi or bilingual chapters; the language is shown on each book.' },
    ],
    cta: { label: 'See books open for chapters', href: '/books?status=accepting_chapters' },
  },
  {
    slug: 'website-development',
    name: 'Author and institution websites',
    tagline: 'A fast, search-friendly website for your books, research and events.',
    summary: 'We build websites for authors, labs and institutions that showcase books, research and events, connected to your WAIMS catalogue so new publications appear automatically.',
    forWhom: ['Authors building a personal brand', 'Research labs and departments', 'Institutions running events and launches'],
    includes: [
      { title: 'Design and build', text: 'Accessible, mobile-first pages in your brand.' },
      { title: 'Catalogue connection', text: 'Books and articles stay in sync through the WAIMS API.' },
      { title: 'Search visibility', text: 'Structured data, sitemaps and fast pages from day one.' },
      { title: 'Handover', text: 'Simple editing and documentation for your team.' },
    ],
    steps: ['Discovery call', 'Design proposal and quote', 'Build and review', 'Launch and handover'],
    faq: [
      { q: 'Do I need hosting?', a: 'We can recommend hosting or deploy to yours; there are no hidden platform fees from us.' },
      { q: 'Will my books update automatically?', a: 'Yes. The site reads your published catalogue through the read-only WAIMS API.' },
    ],
    cta: { label: 'Book a discovery call', href: '/contact?topic=website' },
  },
  {
    slug: 'consultation',
    name: 'Publishing consultation',
    tagline: 'One-to-one advice on what to publish, where, and how.',
    summary: 'A publishing consultation is a one-to-one session with an editor about your manuscript, publishing route, rights, pricing and launch plan, with written next steps afterwards.',
    forWhom: ['First-time authors', 'Researchers choosing between journals, books and reports', 'Institutions planning a publishing programme'],
    includes: [
      { title: 'Manuscript review', text: 'A read of your summary or sample chapter before the call.' },
      { title: 'Route and rights', text: 'Options compared: open access, paid, team book, ISBN and licensing.' },
      { title: 'Launch plan', text: 'Pricing, audience and event ideas for your launch.' },
      { title: 'Written follow-up', text: 'Clear next steps you can act on.' },
    ],
    steps: ['Tell us about your work', 'Pick a time', 'Meet online', 'Get written next steps'],
    faq: [
      { q: 'How long is a session?', a: 'Sessions are typically 30 to 60 minutes, agreed when you book.' },
      { q: 'Is it online?', a: 'Yes, sessions run online with a video link sent after booking.' },
    ],
    cta: { label: 'Ask for a session', href: '/book' },
  },
  {
    slug: 'legal-ipr',
    name: 'Legal & IPR Advisory',
    tagline: 'Expert copyright filing, trademark protection, and licensing advisory for authors.',
    summary: 'Our dedicated legal and intellectual property team handles official Copyright Office registration, publisher agreements, Open Access Creative Commons licensing, and patent literature searches.',
    forWhom: ['Monograph and textbook authors', 'University IP cells', 'Corporate research labs'],
    includes: [
      { title: 'Copyright Registration', text: 'Full diary number tracking with the Government of India Copyright Office.' },
      { title: 'Publishing Contracts', text: 'Drafting and review of author-friendly licensing contracts.' },
      { title: 'Plagiarism Defense', text: 'Legal assessment and DMCA/infringement notice handling.' },
      { title: 'Open Access Licensing', text: 'Advisory on CC-BY, CC-BY-NC, and institutional repository rights.' },
    ],
    steps: ['Consultation & Document Review', 'Filing with ROC/IP Office', 'Diary Generation', 'Registration Certificate'],
    faq: [
      { q: 'Does the author keep copyright?', a: 'Yes. On WAIMS, authors always retain 100% of their underlying copyright.' },
      { q: 'How long does ROC registration take?', a: 'Diary numbers are issued immediately upon filing; final verification follows government statutory periods.' },
    ],
    cta: { label: 'Book Legal Consultation', href: '/book?type=legal' },
  },
  {
    slug: 'tax-gst',
    name: 'Tax, GST & MSME Compliance',
    tagline: 'Streamlined tax accounting, GST compliance, and royalty structuring for scholars.',
    summary: 'Specialized accounting advisory for academic royalties, GST exemptions on scholarly printing, institutional research grant accounting, and Section 80G/12A compliance.',
    forWhom: ['Authors earning book royalties', 'Autonomous colleges', 'Academic societies and trusts'],
    includes: [
      { title: 'Royalty Tax Structuring', text: 'Section 80QQB deduction advisory for book royalties in India.' },
      { title: 'GST Compliance', text: 'Zero-rated export and domestic GST invoices for print and digital editions.' },
      { title: 'Grant Financial Audits', text: 'Fund utilization certificates for government and private research grants.' },
    ],
    steps: ['Financial Assessment', 'Filing Preparation', 'Review Call', 'Filing Submission'],
    faq: [
      { q: 'Are academic book royalties taxable?', a: 'Section 80QQB allows deductions up to ₹3,00,000 on qualifying literary, artistic, and scientific book royalties.' },
    ],
    cta: { label: 'Book Tax Advisory', href: '/book?type=tax' },
  },
  {
    slug: 'accreditation',
    name: 'NAAC & NIRF Institutional Consulting',
    tagline: 'Automated research metric extraction and documentation for higher education accreditation.',
    summary: 'Comprehensive institutional consulting for NAAC Criterion 3.4 (Research Publications and Awards) and NIRF Research and Professional Practice (RPC) metric preparation.',
    forWhom: ['Colleges and universities', 'Deans of Research', 'IQAC coordinators'],
    includes: [
      { title: 'NAAC 3.4 Metric Export', text: 'Standardized tables listing ISBN books, chapters, and Qrate scores.' },
      { title: 'NIRF RPC Compilation', text: 'Citation indexing, faculty publication tracking, and DOI mapping.' },
      { title: 'Institutional Repositories', text: 'Setup of self-hosted, OAI-PMH compliant digital libraries.' },
    ],
    steps: ['Faculty Data Audit', 'Metric Extraction & Formatting', 'Validation Review', 'Final Report Export'],
    faq: [
      { q: 'Can we export direct CSVs?', a: 'Yes. WAIMS provides pre-formatted NAAC Criterion 3.4 and NIRF RPC CSV exports.' },
    ],
    cta: { label: 'Book Institutional Review', href: '/book?type=accreditation' },
  },
  {
    slug: 'kids-coding',
    name: 'Junior Scholar STEM & Kids Coding',
    tagline: 'Inspiring young minds through computational thinking, algorithms, and early publishing.',
    summary: 'Engaging interactive workshops and young author programmes teaching schoolchildren how to code, build interactive books, and publish their first creative or scientific stories.',
    forWhom: ['K-12 schools', 'Young creators aged 8-16', 'STEM education clubs'],
    includes: [
      { title: 'Visual Block Coding', text: 'Hands-on programming using Blockly, Python, and web standards.' },
      { title: 'Junior Author Publishing', text: 'Helping children publish illustrated stories with real ISBN identifiers.' },
      { title: 'Computational Literacy', text: 'Logic puzzles, algorithms, and responsible AI concepts.' },
    ],
    steps: ['Select Workshop Series', 'Live Interactive Sessions', 'Project Building', 'Certificate & Book Launch'],
    faq: [
      { q: 'Is coding experience required?', a: 'No. Courses start with intuitive block programming before progressing to Python.' },
    ],
    cta: { label: 'Enroll in Junior STEM', href: '/book?type=kids-coding' },
  },
  {
    slug: 'education',
    name: 'Curriculum & Open Courseware Advisory',
    tagline: 'Modern syllabus design, digital textbooks, and NEP 2020 alignment for universities.',
    summary: 'Advisory services for academic departments modernizing course syllabi, creating Open Educational Resources (OER), and integrating vocational multidisciplinary education under NEP 2020.',
    forWhom: ['Board of Studies members', 'Academic councils', 'EdTech initiatives'],
    includes: [
      { title: 'NEP 2020 Curriculum Alignment', text: 'Credit-based frameworks and multidisciplinary module structuring.' },
      { title: 'Digital Courseware Publishing', text: 'Interactive digital textbooks with embedded quizzes and audio.' },
      { title: 'Outcome-Based Education (OBE)', text: 'Mapping course outcomes (CO) to program outcomes (PO).' },
    ],
    steps: ['Curriculum Gap Analysis', 'Module Drafting', 'Peer Council Review', 'Digital Rollout'],
    faq: [
      { q: 'Does this cover regional languages?', a: 'Yes. We support bilingual curriculum development in Hindi and English.' },
    ],
    cta: { label: 'Book Curriculum Consultation', href: '/book?type=education' },
  },
];

export const getService = (slug: string) => SERVICES.find((s) => s.slug === slug);
