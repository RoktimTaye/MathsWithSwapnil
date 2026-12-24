export const site = {
  name: 'Maths With Swapnil',
  tagline: 'Learn Smart. Score Higher.',
  catalogue: '/courses',
  dashboard: '/login',
  contact: 'mailto:boruahswapnil96@gmail.com',
  email: 'boruahswapnil96@gmail.com',
  phone: '+91 8334873986',
  phoneHref: 'tel:+918334873986',
  location: 'Kharguli, Guwahati',
  region: 'Assam, India',
  social: {
    instagram: 'https://www.instagram.com/mathswithswapnil2024/',
    youtube: 'https://www.youtube.com/channel/UCvH_IO1FhM_4ZjfYZR4lLbg',
    facebook: 'https://www.facebook.com/p/Mathswithswapnil2024-61583224736954/'
  }
} as const;

export const navigation = [
  { label: 'Courses', href: '/courses' },
  { label: 'Our approach', href: '/approach' },
  { label: 'About Swapnil', href: '/about' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' }
] as const;

export type Subject = {
  slug: string;
  number: string;
  name: string;
  category: string;
  tag: string;
  format: string;
  isLive: boolean;
  price: number;
  originalPrice: number;
  students?: number;
  views: number;
  order: number;
  image: string;
  alt: string;
  detail: string;
  focus: string;
  overview: string;
  modules: readonly string[];
};

export const subjects: readonly Subject[] = [
  {
    slug: 'adre',
    number: '01',
    name: 'ADRE Maths Course',
    category: 'Maths',
    tag: 'Exam track',
    format: 'Live & Recorded',
    isLive: true,
    price: 499,
    originalPrice: 699,
    students: 83,
    views: 410,
    order: 4,
    image: '/images/course-adre-real.jpg',
    alt: 'Students seated in a classroom watching a live presentation',
    detail: 'Build speed and confidence for Assam Direct Recruitment.',
    focus: 'Structured lessons, live classes, and exam-oriented practice.',
    overview: 'Designed specifically around Assam Direct Recruitment maths topics. Every chapter starts from the core concept before building speed through timed practice sets and exam-style mock tests.',
    modules: [
      'Number System & Classification of Numbers',
      'Percentage, Ratio & Proportion Logic',
      'Profit, Loss, Simple & Compound Interest',
      'Time, Work, Speed & Distance Patterns',
      'Data Interpretation & Mock Test Practice'
    ]
  },
  {
    slug: 'quantitative-mathematics',
    number: '02',
    name: 'Quantitative Mathematics',
    category: 'Maths',
    tag: 'Core foundation',
    format: 'Live & Recorded',
    isLive: false,
    price: 599,
    originalPrice: 899,
    views: 320,
    order: 3,
    image: '/images/course-quant-real.jpg',
    alt: 'Three students collaborating with laptops and notebooks at a wooden desk',
    detail: 'Master the concepts behind every calculation.',
    focus: 'Reasoning-first walkthroughs that replace rote formula memorising.',
    overview: 'A deep, concept-first quantitative foundation that removes fear of maths. Learn why formulas work so unfamiliar exam questions feel logical instead of intimidating.',
    modules: [
      'Arithmetic Mastery & Mental Calculation',
      'Algebraic Identities & Linear Equations',
      'Geometry, Lines, Angles & Mensuration',
      'Averages, Mixtures & Alligations',
      'Topic-Wise Assignments & Revision Sessions'
    ]
  },
  {
    slug: 'aptitude',
    number: '03',
    name: 'Aptitude & Reasoning',
    category: 'Aptitude',
    tag: 'Problem solving',
    format: 'Practice-Led',
    isLive: false,
    price: 399,
    originalPrice: 599,
    views: 265,
    order: 2,
    image: '/images/course-aptitude-real.jpg',
    alt: 'Group of students attending a live lecture with a projector screen',
    detail: 'Sharpen patterns, logic, and exam-style problem solving.',
    focus: 'Topic-wise assignments and clear methods for unfamiliar twists.',
    overview: 'Build sharp analytical habits for competitive aptitude rounds. Practise structured approaches to spot patterns quickly and avoid common exam traps.',
    modules: [
      'Number Series & Pattern Recognition',
      'Coding, Decoding & Logical Sequences',
      'Syllogisms, Blood Relations & Directions',
      'Seating Arrangements & Analytical Puzzles',
      'Mixed Timed Aptitude Drills'
    ]
  },
  {
    slug: 'assam-government-exams',
    number: '04',
    name: 'Assam Government Exams',
    category: 'Maths',
    tag: 'Competitive prep',
    format: 'Full Prep Track',
    isLive: true,
    price: 699,
    originalPrice: 999,
    views: 380,
    order: 1,
    image: '/images/course-assam-real.jpg',
    alt: 'Close-up stack of hardcover study books with shallow focus',
    detail: 'Targeted mathematics prep for Assam Police SI & competitive exams.',
    focus: 'Full-length mock tests, recorded revision, and doubt support.',
    overview: 'Focused preparation across Assam state-level competitive examinations. Combine live interactive classes, recorded revision lectures, mock tests, and dedicated doubt clearing.',
    modules: [
      'Exam Pattern & Weightage Breakdown',
      'High-Priority Arithmetic & Quant Chapters',
      'Previous-Year Style Question Practice',
      'Full-Length Timed Mock Assessments',
      'Dedicated Doubt Clearing & Strategy Review'
    ]
  }
];

export function getSubjectBySlug(slug: string): Subject | undefined {
  return subjects.find((s) => s.slug === slug);
}

export const whyChooseItems = [
  {
    number: '01',
    title: 'Concept-Based Teaching',
    detail: 'Understand the “why” behind every solution rather than memorizing formulas.'
  },
  {
    number: '02',
    title: 'Exam-Oriented Preparation',
    detail: 'Focus on the exact topics and question patterns commonly asked in competitive examinations.'
  },
  {
    number: '03',
    title: 'Live Interactive Classes',
    detail: 'Attend live sessions, ask questions, and learn directly from the instructor.'
  },
  {
    number: '04',
    title: 'Recorded Lectures',
    detail: 'Access lessons anytime and revise at your own pace.'
  },
  {
    number: '05',
    title: 'Practice Sets & Mock Tests',
    detail: 'Strengthen your preparation with topic-wise assignments and full-length mock tests.'
  },
  {
    number: '06',
    title: 'Doubt Clearing Support',
    detail: 'Get your questions answered and stay on track throughout your preparation journey.'
  }
] as const;

export const marqueeItems = [
  'Concept-Based Teaching',
  'Live Interactive Classes',
  'Recorded Lectures',
  'Practice Sets & Mock Tests',
  'Doubt Clearing Support',
  'ADRE Preparation',
  'Quantitative Mathematics',
  'Assam Government Exams'
] as const;

export const comparisonRows = [
  {
    topic: 'Starting point',
    typical: 'Starts with shortcut tricks before the idea is clear.',
    swapnil: 'Begins with the reasoning behind every formula so steps stick.'
  },
  {
    topic: 'Class format',
    typical: 'Passive slides with limited room to clear doubts.',
    swapnil: 'Live interactive classes paired with recorded lectures for revision.'
  },
  {
    topic: 'Practice style',
    typical: 'Scattered question sets with little link back to concepts.',
    swapnil: 'Topic-wise assignments and full-length mock tests mapped to exams.'
  },
  {
    topic: 'Support',
    typical: 'Leaves you stuck on unfamiliar exam twists alone.',
    swapnil: 'Dedicated doubt clearing support throughout your preparation.'
  }
] as const;

export const methodSteps = [
  {
    number: '01',
    title: 'Get the concept',
    detail: 'Start with the reasoning behind the formula so every step makes sense.'
  },
  {
    number: '02',
    title: 'Practise & test',
    detail: 'Apply each idea with topic-wise assignments and exam-style mock tests.'
  },
  {
    number: '03',
    title: 'Revise with confidence',
    detail: 'Revisit recorded lectures anytime and clear doubts before exam day.'
  }
] as const;

export const faqItems = [
  {
    q: 'What subjects can I study here?',
    a: 'Popular courses cover ADRE, Quantitative Mathematics, Assam Government Exams, and Aptitude. Open any course page to view the full syllabus and pricing without logging in.'
  },
  {
    q: 'Are classes live or recorded?',
    a: 'Maths With Swapnil combines live interactive classes with recorded lectures so you can learn directly from the instructor and revise at your own pace.'
  },
  {
    q: 'Do courses include practice sets and doubt clearing?',
    a: 'Yes, preparation includes topic-wise practice sets, mock tests, and doubt clearing support to help you stay on track.'
  },
  {
    q: 'Where do I go if I am already a student?',
    a: 'Use Student login to open your learning portal inside this website.'
  },
  {
    q: 'How do I ask a question before joining?',
    a: `Email ${site.email} or call ${site.phone}.`
  }
] as const;
