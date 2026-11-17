/**
 * WAIMS 2.0 Mock Seed Data Generator
 * Seeds sample books, authors, peer review submissions, and Qrate cards for testing.
 */
export const SEED_DATA = {
  users: [
    {
      id: 'a0000000-0000-0000-0000-000000000001',
      name: 'Dr. Chandradeep Hada',
      email: 'chada@university.edu',
      role: 'author'
    },
    {
      id: 'a0000000-0000-0000-0000-000000000002',
      name: 'Prof. Ananya Sharma',
      email: 'asharma@iit.ac.in',
      role: 'qrate_assessor'
    },
    {
      id: 'a0000000-0000-0000-0000-000000000003',
      name: 'Super Administrator',
      email: 'admin@waims.org',
      role: 'super_admin'
    }
  ],
  profiles: [
    {
      userId: 'a0000000-0000-0000-0000-000000000001',
      title: 'Associate Professor',
      phdStream: 'Computer Science & AI',
      designation: 'Head of AI Research',
      institution: 'Indian Institute of Technology',
      academicSummary: 'Researcher focusing on federated learning and decentralized intelligence.',
      orcidId: '0000-0002-1825-0097'
    }
  ],
  books: [
    {
      id: 'b0000000-0000-0000-0000-000000000001',
      title: 'Frontiers in Sustainable Computing & AI',
      subtitle: 'Energy-efficient architectures and Green Algorithms',
      slug: 'frontiers-sustainable-computing-ai',
      bookType: 'common',
      theme: 'Sustainable Technology',
      capacityPages: 250,
      currentPages: 110,
      status: 'accepting_chapters',
      language: 'en',
      authorId: 'a0000000-0000-0000-0000-000000000001'
    }
  ],
  plans: [
    {
      name: 'Chapter Placement Slot',
      slug: 'chapter-slot',
      priceInr: 2999,
      priceUsd: 49,
      description: 'Single peer-reviewed chapter placement with full ISBN, DOI, and Qrate Scorecard.'
    },
    {
      name: 'Individual Book Publishing',
      slug: 'full-book',
      priceInr: 19999,
      priceUsd: 299,
      description: 'Complete individual author monograph publication, hardbound + digital print + podcast.'
    }
  ]
};
