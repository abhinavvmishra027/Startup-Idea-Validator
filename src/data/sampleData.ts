import type { ValidatorDatabase } from '../types/validator';

export const DEMO_VALIDATOR_DATA: ValidatorDatabase = {
  activeIdeaId: 'idea-lab-swap',
  ideas: [
    {
      id: 'idea-lab-swap',
      name: 'Campus Lab & Equipment Exchange',
      industry: 'EdTech & Campus Tools',
      problemDescription:
        'First- and second-year STEM undergraduates spend $300–$550 every semester on single-course lab kits, dissection sets, and graphing calculators that sit unused in dorm closets after finals, while campus bookstore buybacks return less than 15% of retail cost.',
      targetAudience:
        'First- and second-year STEM undergraduates at large commuter and residential universities',
      proposedSolution:
        'A verified campus-email peer rental and swap board indexed by course code so upper-year students can rent or pass down exact-edition lab kits to incoming students before syllabus week.',
      currentAlternatives:
        'Campus bookstore rentals, Facebook Marketplace, scattered Discord class servers, or buying brand-new kits online.',
      whyImportant:
        'High upfront textbook and lab gear expenses hit students before financial aid clears, pushing many to delay lab participation or skip optional sections.',
      geographicMarket: 'North American & Indian University Campuses (pilot at 1–2 engineering colleges)',
      createdAt: '2026-11-18T10:00:00.000Z',
      updatedAt: '2026-12-06T14:20:00.000Z',
    },
    {
      id: 'idea-mentor-brief',
      name: 'Incubator Founder Check-In Studio',
      industry: 'B2B SaaS & Productivity',
      problemDescription:
        'Student teams in university incubators often arrive at mentor office hours with verbal updates only, spending the first 20 of 30 minutes recapping background context instead of reviewing customer discovery evidence and blockers.',
      targetAudience:
        'University entrepreneurship cell cohorts, student startup teams, and volunteer alumni mentors',
      proposedSolution:
        'A structured pre-meeting validation brief where teams log hypotheses tested, direct interview quotes, and top blockers 24 hours ahead of mentor office hours.',
      currentAlternatives:
        'Unstructured Google Docs, slide decks updated once a semester, WhatsApp groups, and verbal recaps.',
      whyImportant:
        'Volunteer mentors have limited time; better prep turns unfocused catch-up calls into actionable feedback.',
      geographicMarket: 'University Accelerators & College E-Cells',
      createdAt: '2026-11-24T09:15:00.000Z',
      updatedAt: '2026-12-07T11:10:00.000Z',
    },
  ],
  analyses: [
    {
      id: 'analysis-demo-1',
      ideaId: 'idea-lab-swap',
      engine: 'demo',
      generatedAt: '2026-12-05T16:00:00.000Z',
      problemClarity:
        'The financial pain ($300–$550/semester) is concrete and seasonal, peaking during syllabus week. The biggest clarity gap is distinguishing physical hardware (calculators, goggles, breadboards) from publisher-locked access codes.',
      targetCustomerAnalysis:
        'Two-sided campus marketplace requiring synchronized supply from upper-year students and urgent demand from incoming freshmen within the same academic department.',
      customerPainPoints: [
        'Large upfront cash outlay before financial aid or stipends arrive.',
        'Uncertainty over whether used kits match the professor’s current semester syllabus.',
        'Friction and safety hesitation when meeting strangers from public classifieds.',
      ],
      existingAlternativesAnalysis:
        'Campus bookstores offer convenience and guaranteed compatibility at steep markups; Discord/WhatsApp groups are free but chaotic and lack search by course code.',
      proposedSolutionAssessment:
        'Indexing listings strictly by course code and building a lightweight .edu verification flow solves discovery, though early liquidity can be tested manually with a shared spreadsheet before coding a full app.',
      keyAssumptions: [
        'Upper-year students retain physical lab kits and are motivated by $15–$30 rental payouts.',
        'Professors reuse the same hardware kits without single-use digital license locks.',
        'Students will coordinate on-campus handoffs without escrow disputes.',
      ],
      potentialRisks: [
        'Publisher digital bundling could make second-hand physical kits unusable.',
        'Seasonality creates intense 2-week spikes followed by 14 weeks of low activity.',
      ],
      missingInformation: [
        'Exact percentage of STEM courses at the pilot campus that require physical kits without digital access codes.',
        'Average price point at which upper-year students bother listing an item.',
      ],
      suggestedExperiments: [
        {
          title: 'Syllabus & Bookstore Audit',
          method: 'Desk Audit (48 hrs)',
          goal: 'Inspect 15 high-enrollment STEM syllabi to count reusable physical kits vs. single-use codes.',
        },
        {
          title: 'Manual WhatsApp/Form Matching Pilot',
          method: 'Concierge MVP',
          goal: 'Collect 15 supply listings from sophomores using a simple form before writing marketplace code.',
        },
      ],
    },
  ],
  canvases: {
    'idea-lab-swap': {
      ideaId: 'idea-lab-swap',
      customerSegment: '1st- & 2nd-year STEM undergraduates (buyers) + 3rd/4th-year STEM majors (lenders)',
      problemStatement:
        'Students overpay $300–$550/semester for specialized physical lab kits used for only 12–14 weeks while bookstore buybacks return under 15%.',
      existingAlternatives:
        'Campus bookstore rentals, Facebook Marketplace, departmental Discord servers, Amazon new purchases.',
      proposedSolution:
        'Course-code indexed campus rental board verified by university email with standardized condition checklists.',
      keyAssumptions: [
        'Upper-year students keep kits and will rent them for $20–$35.',
        'Courses keep identical kit requirements across at least 2 consecutive semesters.',
      ],
      expectedOutcomes: [
        'Borrowers save 50–70% compared to bookstore retail prices.',
        'Lenders recover $40–$80 per semester on idle gear.',
      ],
      evidenceCollected: [
        '2 informal chats in Chemistry lounge confirmed students spent ~$140 on goggles + molecular model kits used for 1 term.',
      ],
      unansweredQuestions: [
        'How many courses require non-transferable online homework codes inside the physical kit?',
        'What deposit or student-ID hold prevents unreturned calculators?',
      ],
      updatedAt: '2026-12-06T14:20:00.000Z',
    },
    'idea-mentor-brief': {
      ideaId: 'idea-mentor-brief',
      customerSegment: 'Student startup cohorts in college incubators and alumni mentors',
      problemStatement:
        'Mentor office hours lose 60%+ of session time to verbal background recaps instead of evidence review.',
      existingAlternatives: 'Google Docs, Notion templates, email threads, slide decks.',
      proposedSolution:
        '2-minute pre-session validation brief tracking assumptions tested and interview evidence.',
      keyAssumptions: [
        'Alumni mentors will actually read a brief sent 24 hours before a call.',
      ],
      expectedOutcomes: ['Mentors jump directly to actionable blockers in minute one.'],
      evidenceCollected: [],
      unansweredQuestions: ['Do mentors prefer email digests or a web link before Zoom calls?'],
      updatedAt: '2026-12-07T11:10:00.000Z',
    },
  },
  canvasBackups: {},
  competitors: [
    {
      id: 'comp-1',
      ideaId: 'idea-lab-swap',
      name: 'University Bookstore Rental',
      productDescription: 'Official campus bookstore textbook and lab manual rental desk.',
      targetCustomers: 'All enrolled university students',
      pricingInfo: '50%–75% of retail price per semester',
      strengths: 'Guaranteed professor compatibility, immediate pickup on campus, financial aid integration.',
      weaknesses: 'Expensive, rarely rents physical lab hardware/calculators, low buyback payouts.',
      differentiation: 'Peer-to-peer pricing (60%+ cheaper) and includes physical hardware/lab kits.',
      priceScore: 9,
      focusScore: 4,
      createdAt: '2026-11-20T10:00:00.000Z',
    },
    {
      id: 'comp-2',
      ideaId: 'idea-lab-swap',
      name: 'Facebook Marketplace / Local Classifieds',
      productDescription: 'General peer-to-peer classified listings across the city.',
      targetCustomers: 'General local residents and students',
      pricingInfo: 'Free to list; negotiated buyer/seller prices',
      strengths: 'Large user base, zero listing fees, instant messaging.',
      weaknesses: 'Not indexed by course code, unverified non-students, high flake rate.',
      differentiation: '.edu verification, course-code search, and campus pickup spots.',
      priceScore: 3,
      focusScore: 2,
      createdAt: '2026-11-21T12:00:00.000Z',
    },
    {
      id: 'comp-3',
      ideaId: 'idea-lab-swap',
      name: 'Departmental Discord / WhatsApp Groups',
      productDescription: 'Informal student-run chat channels where seniors post items for sale.',
      targetCustomers: 'Students within a specific club or major',
      pricingInfo: 'Free',
      strengths: 'High peer trust within the same major.',
      weaknesses: 'Messages get buried within hours; impossible to filter by course or availability.',
      differentiation: 'Structured searchable inventory with condition photos and reservation dates.',
      priceScore: 2,
      focusScore: 7,
      createdAt: '2026-11-22T15:30:00.000Z',
    },
  ],
  questions: [
    {
      id: 'iq-1',
      ideaId: 'idea-lab-swap',
      question: 'Walk me through how you sourced every textbook and lab kit you needed for your science courses this semester.',
      theme: 'Existing Behavior',
      createdAt: '2026-11-19T09:00:00.000Z',
    },
    {
      id: 'iq-2',
      ideaId: 'idea-lab-swap',
      question: 'What was the hardest or most frustrating part of getting the right lab materials on time?',
      theme: 'Problem Understanding',
      createdAt: '2026-11-19T09:05:00.000Z',
    },
    {
      id: 'iq-3',
      ideaId: 'idea-lab-swap',
      question: 'Where did you look first when trying to save money on course gear, and why did you choose that option?',
      theme: 'Current Alternatives',
      createdAt: '2026-11-19T09:10:00.000Z',
    },
    {
      id: 'iq-4',
      ideaId: 'idea-lab-swap',
      question: 'Roughly how much did you spend out-of-pocket on required lab kits or calculators across the past two semesters?',
      theme: 'Financial / Time Impact',
      createdAt: '2026-11-19T09:15:00.000Z',
    },
    {
      id: 'iq-5',
      ideaId: 'idea-lab-swap',
      question: 'What happened to the lab equipment and calculators from courses you already finished?',
      theme: 'Previous Attempts',
      createdAt: '2026-11-19T09:20:00.000Z',
    },
    {
      id: 'iq-6',
      ideaId: 'idea-lab-swap',
      question: 'How often do your courses require brand-new lab kits versus equipment you could reuse from an upper-year student?',
      theme: 'Problem Frequency',
      createdAt: '2026-11-19T09:25:00.000Z',
    },
    {
      id: 'iq-7',
      ideaId: 'idea-lab-swap',
      question: 'If you could change one thing about how students get and pass along course lab gear, what would matter most to you?',
      theme: 'Desired Improvements',
      createdAt: '2026-11-19T09:30:00.000Z',
    },
  ],
  interviews: [
    {
      id: 'int-1',
      ideaId: 'idea-lab-swap',
      participantLabel: 'Student A (Sophomore ChemE)',
      participantSegment: '2nd-year Chemical Engineering undergraduate',
      scheduledDate: '2026-12-02',
      status: 'Completed',
      notes: 'Spent $340 in freshman fall. Still keeps TI-84 calculator and organic chemistry kit in dorm drawer because bookstore offered $12.',
      responses: {
        'iq-1': 'Ordered kit from campus bookstore during week 1 after professor warned wrong kits would lose lab credit.',
        'iq-2': 'Waiting 5 days for shipping and paying $185 upfront before part-time paycheck arrived.',
        'iq-4': '$340 in Fall, ~$210 in Spring.',
        'iq-5': 'Still sitting in my closet. Tried posting in Discord once but nobody saw it.',
      },
      createdAt: '2026-11-28T10:00:00.000Z',
      updatedAt: '2026-12-02T16:30:00.000Z',
    },
    {
      id: 'int-2',
      ideaId: 'idea-lab-swap',
      participantLabel: 'Student B (Incoming Bio Freshman)',
      participantSegment: '1st-year Biology undergraduate',
      scheduledDate: '2026-12-10',
      status: 'Planned',
      notes: 'Scheduled 15-min coffee chat after Bio 101 lab.',
      responses: {},
      createdAt: '2026-12-05T14:00:00.000Z',
      updatedAt: '2026-12-05T14:00:00.000Z',
    },
  ],
  validations: [
    {
      id: 'val-1',
      ideaId: 'idea-lab-swap',
      assumption: 'Upper-year STEM students keep unused lab kits and are willing to lend them for $20–$35.',
      hypothesis: 'If we post a manual sign-up form in 3 sophomore engineering group chats, at least 15 students will list kits within 5 days.',
      evidenceRequired: '15 verified student kit listings with photos and willingness to meet on campus.',
      experimentDesign: 'Manual Google Form + spreadsheet matching board shared in 3 engineering Discord channels.',
      observations: 'Posted in 2 of 3 channels so far; 6 listings received in 48 hours (4 calculators, 2 Arduino kits).',
      results: 'Early supply signal for calculators & electronics; still testing Chemistry lab kits.',
      confidenceLevel: 'Medium',
      nextActions: 'Post in Chemistry sophomore Discord and interview 5 more lenders about pricing.',
      status: 'Testing',
      updatedAt: '2026-12-04T18:00:00.000Z',
    },
    {
      id: 'val-2',
      ideaId: 'idea-lab-swap',
      assumption: 'Professors reuse the exact same physical lab kits without single-use digital access codes.',
      hypothesis: 'At least 60% of the top 15 high-enrollment STEM courses allow reused physical kits without mandatory new license codes.',
      evidenceRequired: 'Syllabus & bookstore audit across 15 STEM courses.',
      experimentDesign: 'Audit Spring semester course syllabus requirements and bookstore bundle policies.',
      observations: 'Not yet started.',
      results: 'Pending audit.',
      confidenceLevel: 'Low',
      nextActions: 'Download 15 STEM course supply lists from campus portal this week.',
      status: 'Not tested',
      updatedAt: '2026-12-03T10:00:00.000Z',
    },
    {
      id: 'val-3',
      ideaId: 'idea-lab-swap',
      assumption: 'Students pay significant markups at campus bookstores and dislike buyback rates.',
      hypothesis: 'Over 70% of interviewed STEM students report spending $250+ and feeling frustrated by buyback offers.',
      evidenceRequired: 'At least 10 student discovery interviews confirming spend and frustration.',
      experimentDesign: 'Structured 15-minute customer discovery interviews.',
      observations: 'First 3 interviews confirmed $280–$420 spend and <15% buyback frustration; need 7 more interviews.',
      results: 'Consistent pain described in initial conversations; sample size still small.',
      confidenceLevel: 'Medium',
      nextActions: 'Complete 7 remaining freshman/sophomore interviews before drawing conclusions.',
      status: 'Supported by evidence',
      updatedAt: '2026-12-06T09:30:00.000Z',
    },
  ],
  activities: [
    {
      id: 'act-1',
      ideaId: 'idea-lab-swap',
      ideaName: 'Campus Lab & Equipment Exchange',
      action: 'Recorded interview responses from Student A (Sophomore ChemE)',
      module: 'Customer Interviews',
      timestamp: '2026-12-02T16:30:00.000Z',
    },
    {
      id: 'act-2',
      ideaId: 'idea-lab-swap',
      ideaName: 'Campus Lab & Equipment Exchange',
      action: 'Updated validation status to Testing on lender supply assumption',
      module: 'Validation Tracker',
      timestamp: '2026-12-04T18:00:00.000Z',
    },
    {
      id: 'act-3',
      ideaId: 'idea-lab-swap',
      ideaName: 'Campus Lab & Equipment Exchange',
      action: 'Generated structured Demo Analysis hypotheses',
      module: 'New Analysis',
      timestamp: '2026-12-05T16:00:00.000Z',
    },
  ],
};
