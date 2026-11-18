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
    cta: { label: 'Ask for a session', href: '/contact?topic=consultation' },
  },
];

export const getService = (slug: string) => SERVICES.find((s) => s.slug === slug);
