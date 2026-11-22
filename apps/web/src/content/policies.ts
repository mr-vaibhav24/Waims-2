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
  {
    slug: 'ethics',
    title: 'Publication Ethics & Integrity Policy',
    summary: 'COPE-aligned publication ethics standards, authorship criteria, research integrity, and retraction protocols.',
    updated: '2026-11-22',
    draft: false,
    sections: [
      { heading: 'Authorship & Attribution', body: ['All authors listed on a manuscript must have made substantial contributions to the conception, design, execution, or interpretation of the reported research.', 'Ghost authorship and gift authorship are strictly prohibited. Every author must review and approve the final version submitted for publication.'] },
      { heading: 'Plagiarism & Originality Standards', body: ['Manuscripts are screened through automated semantic similarity engines. Submissions with verbatim copying, paraphrasing without attribution, or recycling previously published text without disclosure will be rejected immediately.'] },
      { heading: 'Human & Animal Subject Approvals', body: ['Any study involving human participants or animal models must state compliance with ethical review committee guidelines and cite the Institutional Ethics Committee (IEC/IRB) approval protocol number.'] },
      { heading: 'Corrections, Expressions of Concern & Retractions', body: ['Where minor unintended errors are identified post-publication, a formal Corrigendum or Erratum is linked to the online version.', 'In cases of fabricated data, irreproducible claims, or compromised authorship, WAIMS initiates a formal investigation and issues a Retraction notice clearly detailing the grounds.'] },
    ],
  },
  {
    slug: 'ai-use',
    title: 'AI Use, Transparency & Non-Training Guarantee',
    summary: 'Rules on generative AI disclosure, author responsibility, and WAIMS explicit guarantee never to train models on author manuscripts.',
    updated: '2026-11-22',
    draft: false,
    sections: [
      { heading: 'Author AI Disclosure', body: ['Authors who employ large language models or generative AI tools for writing assistance, translation, or literature synthesis must disclose the tool, model version, and specific prompts used in an "AI-Assisted Declaration" section.', 'AI software cannot be listed as an author or co-author under any circumstances, as AI tools cannot take legal responsibility for the integrity of the findings.'] },
      { heading: 'Zero-Training Guarantee', body: ['WAIMS guarantees that author manuscripts, drafts, and data uploaded to the portal are never used to train, fine-tune, or calibrate public or proprietary artificial intelligence models.', 'Inference calls made through WAIMS AI features (such as dictation beautification or Qrate drafting) are ephemeral, processed in volatile RAM, and never stored for model training.'] },
      { heading: 'Human Assessor Finality', body: ['All AI-generated assessments or editorial recommendations must be audited and verified by a human academic editor before being applied to the publication or awarded a public score.'] },
    ],
  },
  {
    slug: 'copyright',
    title: 'Author Copyright & Open Access Licensing',
    summary: 'How copyright ownership remains 100% with the author, and how Open Access licenses protect your work.',
    updated: '2026-11-22',
    draft: false,
    sections: [
      { heading: 'Authors Retain 100% Copyright', body: ['Unlike traditional academic publishers who demand complete copyright assignment, WAIMS authors retain full, unencumbered copyright in their monographs, books, and chapters.', 'Authors grant WAIMS a non-exclusive worldwide licence to typeset, print, distribute, index, and host the publication across digital and print formats.'] },
      { heading: 'Creative Commons Licensing Options', body: ['Authors can choose between standard all-rights-reserved publication or Open Access under Creative Commons licenses (CC-BY 4.0 or CC-BY-NC 4.0), maximizing scholarly citation while preserving moral rights.'] },
      { heading: 'Government of India Copyright Filing', body: ['For authors desiring statutory legal copyright registration, WAIMS assists in filing official applications with the Registrar of Copyrights (ROC), Government of India, tracking diary numbers until certification.'] },
    ],
  },
  {
    slug: 'pricing-transparency',
    title: 'Transparent Pricing & Fees Policy',
    summary: 'Fixed-fee publishing schedules, zero upfront charges before acceptance, and full GST billing transparency.',
    updated: '2026-11-22',
    draft: false,
    sections: [
      { heading: 'No Submission Fees', body: ['WAIMS never charges authors a submission fee to review or assess a manuscript. You can submit your draft, receive an automated similarity report, and get an initial editorial review at zero cost.'] },
      { heading: 'Fees Only Upon Formal Acceptance', body: ['Publication, formatting, and ISBN registration fees are invoiced only after the author accepts the editorial report and decides to proceed with publication.', 'All fees are published on our transparent pricing page. There are no hidden charges, expedited review surcharges, or page-count penalties.'] },
      { heading: 'GST Invoicing & Royalty Payouts', body: ['Every transaction receives a formal tax invoice compliant with Indian GST regulations. Royalties are calculated on net receipts and paid directly into author bank accounts via NEFT/RTGS with complete statement breakdowns.'] },
    ],
  },
  {
    slug: 'qrate-rubric',
    title: 'Qrate Assessment Methodology & Public Rubric',
    summary: 'The objective 7-band assessment rubric measuring research depth, innovation, social impact, and UN SDG alignment.',
    updated: '2026-11-22',
    draft: false,
    sections: [
      { heading: 'Assessment Dimensions', body: ['Qrate scores publications on a 0-100 scale across five fundamental scholarly dimensions: Research Rigor & Methodology (25%), Conceptual Innovation (20%), Practical / Social Utility (20%), Scholarly Sourcing & Literature (20%), and UN Sustainable Development Goals (SDG) Alignment (15%).'] },
      { heading: 'Score Bands', body: ['Scores map directly to 7 standardized bands: B (50-59), B+ (60-69), B++ (70-79), A (80-84), A+ (85-89), A++ (90-94), and A+++ (95-100). Scores below 50 receive an action-oriented revision plan without public band assignment.'] },
      { heading: 'No Pay-for-Grade Guarantee', body: ['Qrate cannot be bought or influenced by commercial sponsorships. Assessors are blinded to author commercial tiers. Furthermore, authors have the right to request an independent second assessment if they dispute an assessor adjustment.'] },
    ],
  },
];

export const policyBySlug = (slug: string) => POLICIES.find((p) => p.slug === slug);
