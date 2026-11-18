/*
 * P1-T13 policy texts. DRAFTS based on owner decisions (DPDP Act, GST invoices, author keeps
 * copyright, AI-assisted review with human sign-off). Items marked [TO CONFIRM] need the owner /
 * a lawyer before launch; the page shows a draft notice while `draft: true`.
 * Edit the text here; pages update automatically.
 */
export interface PolicySection { heading: string; body: string[] }
export interface Policy { slug: string; title: string; summary: string; updated: string; draft: boolean; sections: PolicySection[] }

export const POLICIES: Policy[] = [
  {
    slug: 'privacy',
    title: 'Privacy policy',
    summary: 'What personal data WAIMS collects, why, how long we keep it and your rights under India’s Digital Personal Data Protection Act, 2023 (DPDP).',
    updated: '2026-11-20',
    draft: true,
    sections: [
      { heading: 'Who we are', body: ['WAIMS operates this website and the WAIMS publishing services. Data fiduciary: [TO CONFIRM: legal entity name, address and contact email for privacy requests].'] },
      { heading: 'What we collect', body: [
        'Account data: name, email address, password (stored only as a secure hash), role and, if you enable it, two-factor authentication settings.',
        'Publishing data: manuscripts, chapters, comments, review decisions and version history you create on WAIMS.',
        'Payment data: billing name, address, GSTIN (if provided) and invoice records. Card and bank details are handled by our payment providers; WAIMS does not store them.',
        'Usage data: pages visited and actions taken, used to keep the service secure and improve it. Analytics cookies are used only with your consent.',
      ] },
      { heading: 'Why we use it', body: [
        'To provide the services you ask for (writing, review, publishing, audio, events), to issue GST invoices, to keep accounts secure, and to meet legal obligations.',
        'We do not sell personal data. Manuscripts are processed by AI tools only to provide features you use (such as grammar checks or the AI-assisted editorial review), and never to train third-party models.',
      ] },
      { heading: 'How long we keep it', body: ['Account data is kept while your account is active and deleted or anonymised after closure, except where the law requires us to keep records (for example invoices for the period required by GST rules). [TO CONFIRM: exact retention periods].'] },
      { heading: 'Your rights', body: [
        'Under the DPDP Act you can ask to access, correct or erase your personal data, withdraw consent and nominate another person to exercise your rights. You can also raise a grievance with us and, if unresolved, with the Data Protection Board of India.',
        'Send requests to [TO CONFIRM: privacy contact email]. We respond within the time limits set by law.',
      ] },
      { heading: 'Security and breaches', body: ['We protect data with encryption in transit, access controls, audit logs and regular reviews. If a personal data breach occurs we will inform affected users and the Data Protection Board as required by law.'] },
      { heading: 'Cookies', body: ['Essential cookies keep you signed in and remember your language. Optional analytics cookies are set only if you accept them in the cookie banner; you can change your choice at any time from the footer link “Cookie settings”.'] },
    ],
  },
  {
    slug: 'terms',
    title: 'Terms of use',
    summary: 'The rules for using WAIMS: accounts, your content, publishing, payments and acceptable use.',
    updated: '2026-11-20',
    draft: true,
    sections: [
      { heading: 'Your account', body: ['You must give accurate information and keep your password safe. You are responsible for activity on your account. Institutions are responsible for the members they invite.'] },
      { heading: 'Your content and copyright', body: [
        'You keep the copyright in the work you publish on WAIMS. You give WAIMS a licence to host, format, distribute and promote your published work as described in your publishing plan.',
        'You confirm that your work is original or that you have the rights to use it. Works are checked for similarity; plagiarised or infringing content can be removed.',
      ] },
      { heading: 'Editorial review and Qrate', body: ['WAIMS uses AI-assisted editorial review followed by a human editor’s decision. A Qrate is an assessment by WAIMS assessors, not a guarantee of quality or an impact factor, and it cannot be bought.'] },
      { heading: 'Payments', body: ['Prices are shown in INR or USD with GST where applicable, and a GST invoice is issued for every purchase. Refunds follow the Refunds and cancellations policy.'] },
      { heading: 'Acceptable use', body: ['Do not upload unlawful, harmful or misleading content, try to break the security of the service, scrape it at scale, or impersonate others.'] },
      { heading: 'Liability and law', body: ['[TO CONFIRM: limitation of liability, governing law (India) and jurisdiction (city)].'] },
    ],
  },
  {
    slug: 'refunds',
    title: 'Refunds and cancellations',
    summary: 'When you can cancel a plan, service or ticket and how refunds are paid.',
    updated: '2026-11-20',
    draft: true,
    sections: [
      { heading: 'Plans and subscriptions', body: ['You can cancel a subscription at any time; it stays active until the end of the paid period. [TO CONFIRM: whether unused periods are refunded].'] },
      { heading: 'Publishing and services', body: ['Once editorial work, formatting or registration (ISBN/DOI) has started, the fee for that work is not refundable. Before work starts you can cancel for a full refund. [TO CONFIRM: cancellation window in days].'] },
      { heading: 'Event tickets', body: ['[TO CONFIRM: ticket cancellation deadline and refund percentage].'] },
      { heading: 'How refunds are paid', body: ['Refunds go back to the original payment method through our payment provider, with a GST credit note. [TO CONFIRM: processing time in working days].'] },
    ],
  },
  {
    slug: 'editorial',
    title: 'Editorial policy',
    summary: 'How WAIMS reviews, assesses and publishes work, and how we handle ethics questions.',
    updated: '2026-11-20',
    draft: true,
    sections: [
      { heading: 'Review process', body: ['Every submission gets automated checks (completeness, similarity), an AI-assisted editorial review, and a decision by a human editor or proofreader. Authors see comments and can respond and resubmit.'] },
      { heading: 'Qrate assessment', body: ['Qrate assesses research depth, innovation, social benefit, UN SDG alignment and related lenses. The AI produces a draft; a WAIMS assessor confirms or adjusts it, with notes for large changes. Only confirmed Qrates are shown publicly. Authors can appeal, and payment never influences a Qrate.'] },
      { heading: 'Originality and AI use', body: ['Plagiarism is not accepted. Authors must disclose significant use of AI writing tools; WAIMS adds an AI-assistance disclosure where required.'] },
      { heading: 'Corrections and retractions', body: ['Errors are corrected with a visible note. Works can be retracted for serious problems such as plagiarism or fabricated data, with the reason stated.'] },
      { heading: 'Conflicts of interest', body: ['Reviewers, assessors and jury members declare conflicts and do not assess work they are connected to.'] },
    ],
  },
];

export const policyBySlug = (slug: string) => POLICIES.find((p) => p.slug === slug);
