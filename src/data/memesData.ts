export const MEME_CATEGORIES = [
  'Startup Ideas',
  'Funding Problems',
  'Coding Struggles',
  'Market Validation',
  'Founder Life',
  'AI & Technology',
  'College Entrepreneur Life',
] as const;

export type MemeCategory = (typeof MEME_CATEGORIES)[number];

export type MemeSceneId =
  | 'friends_nodding'
  | 'palette_overthink'
  | 'ai_budget'
  | '2am_9am_java'
  | 'code_works_magic'
  | 'nice_bro_validation'
  | 'empty_wallet_deck'
  | 'scope_creep_rocket'
  | 'dorm_hackathon'
  | 'pivot_whiteboard'
  | 'wrapper_pitch'
  | 'ramen_runway'
  | 'commit_sunday'
  | 'survey_ghosted';

export interface StartupMeme {
  id: string;
  title: string;
  category: MemeCategory;
  caption: string;
  topLabel: string;
  bottomLabel: string;
  scene: MemeSceneId;
  baseLikes: number;
}

export const STARTUP_MEMES: StartupMeme[] = [
  {
    id: 'meme-first-customer',
    title: 'The Enthusiastic Non-Customer',
    category: 'Market Validation',
    caption:
      'When your friends love your startup idea but nobody wants to become your first customer.',
    topLabel: '"BRO THIS WILL BLOW UP!"',
    bottomLabel: '"Wait, $5/month? Let me check later."',
    scene: 'friends_nodding',
    baseLikes: 42,
  },
  {
    id: 'meme-mvp-palette',
    title: 'Weekend MVP Priorities',
    category: 'Startup Ideas',
    caption:
      "Me: I'll build an MVP this weekend. Also me: Still choosing the project color palette.",
    topLabel: 'HOUR 1: BUILD CORE FEATURE',
    bottomLabel: 'HOUR 14: #7865D9 vs #7966DA',
    scene: 'palette_overthink',
    baseLikes: 58,
  },
  {
    id: 'meme-ai-budget',
    title: 'High Potential, Zero Runway',
    category: 'Funding Problems',
    caption:
      'When the AI says your startup idea has potential but your budget says otherwise.',
    topLabel: 'AI: "STRONG TAM POTENTIAL"',
    bottomLabel: 'BANK ACCOUNT: $14.20',
    scene: 'ai_budget',
    baseLikes: 37,
  },
  {
    id: 'meme-2am-java',
    title: 'Dual Life of a Student Founder',
    category: 'College Entrepreneur Life',
    caption:
      'Founder at 2 AM: This idea will change the world. Founder at 9 AM: I have a Java assignment.',
    topLabel: '2:00 AM: UNICORN ENERGY',
    bottomLabel: '9:00 AM: NULLPOINTEREXCEPTION',
    scene: '2am_9am_java',
    baseLikes: 64,
  },
  {
    id: 'meme-code-works',
    title: 'Quantum Debugging',
    category: 'Coding Struggles',
    caption:
      "When your code finally works and you don't remember what you changed.",
    topLabel: 'DO NOT TOUCH ANYTHING',
    bottomLabel: 'GIT COMMIT -M "FIXED IT SOMEHOW"',
    scene: 'code_works_magic',
    baseLikes: 71,
  },
  {
    id: 'meme-nice-bro',
    title: 'The "Nice Bro" Trap',
    category: 'Market Validation',
    caption:
      "When you ask 10 friends to validate your idea and all 10 say 'Nice bro'.",
    topLabel: 'FOUNDER: "WOULD YOU USE THIS?"',
    bottomLabel: '10/10 FRIENDS: "NICE BRO"',
    scene: 'nice_bro_validation',
    baseLikes: 49,
  },
  {
    id: 'meme-pitch-deck-wallet',
    title: 'Pre-Seed Reality Check',
    category: 'Funding Problems',
    caption:
      'Polishing a 20-slide investor deck while deciding if extra cheese fits this week’s runway.',
    topLabel: 'SLIDE 14: $10B MARKET',
    bottomLabel: 'DINNER: INSTANT NOODLES',
    scene: 'empty_wallet_deck',
    baseLikes: 33,
  },
  {
    id: 'meme-scope-creep',
    title: 'Just One More Feature',
    category: 'Startup Ideas',
    caption:
      'Started with a 1-page signup form. Somehow now building real-time multiplayer dashboards before talking to 1 user.',
    topLabel: 'DAY 1: SIMPLE VALIDATION',
    bottomLabel: 'DAY 5: CUSTOM MICROSERVICES',
    scene: 'scope_creep_rocket',
    baseLikes: 29,
  },
  {
    id: 'meme-ai-wrapper',
    title: 'Pitching During AI Season',
    category: 'AI & Technology',
    caption:
      'Adding "AI-powered" to the pitch deck slide so the demo feels 40% more futuristic.',
    topLabel: 'SPREADSHEET + FORM',
    bottomLabel: 'AUTONOMOUS WORKFLOW ENGINE',
    scene: 'wrapper_pitch',
    baseLikes: 45,
  },
  {
    id: 'meme-founder-sleep',
    title: 'Founder Calendar Math',
    category: 'Founder Life',
    caption:
      'Scheduling a 15-minute customer call that turns into 3 hours of rethinking your entire business model.',
    topLabel: 'BEFORE CALL: WE ARE READY',
    bottomLabel: 'AFTER CALL: BACK TO CANVAS',
    scene: 'pivot_whiteboard',
    baseLikes: 36,
  },
  {
    id: 'meme-dorm-demo',
    title: 'Promptathon Crunch Time',
    category: 'College Entrepreneur Life',
    caption:
      'Deploying the production build 4 minutes before judges walk up to the table.',
    topLabel: '3:56 PM: NPM RUN BUILD',
    bottomLabel: '4:00 PM: "IT RUNS ON LOCALHOST"',
    scene: 'dorm_hackathon',
    baseLikes: 53,
  },
  {
    id: 'meme-sunday-deploy',
    title: 'Never Deploy Before Sleep',
    category: 'Coding Struggles',
    caption:
      'Fixing "one tiny CSS alignment issue" at 11:45 PM and waking up your entire layout.',
    topLabel: 'JUST A 2-MINUTE FIX',
    bottomLabel: 'WHY IS THE SIDEBAR IN FOOTER',
    scene: 'commit_sunday',
    baseLikes: 41,
  },
  {
    id: 'meme-runway-coffee',
    title: 'Bootstrap Fuel Economics',
    category: 'Founder Life',
    caption:
      'Converting iced coffee and stubborn optimism directly into customer discovery notes.',
    topLabel: 'RUNWAY: 6 MONTHS',
    bottomLabel: 'CAFFEINE DEPENDENCY: CRITICAL',
    scene: 'ramen_runway',
    baseLikes: 31,
  },
  {
    id: 'meme-ai-hallucination',
    title: 'When AI Agrees Too Much',
    category: 'AI & Technology',
    caption:
      'Asking an LLM if your idea is good vs. asking an actual skeptical customer at 8 AM.',
    topLabel: 'LLM: "BRILLIANT CONCEPT!"',
    bottomLabel: 'CUSTOMER: "I JUST USE EXCEL."',
    scene: 'survey_ghosted',
    baseLikes: 52,
  },
];

/**
 * Deterministic Meme of the Day based on calendar date.
 */
export function getFeaturedMemeIndex(total = STARTUP_MEMES.length): number {
  const now = new Date();
  const daySeed =
    now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
  return daySeed % Math.max(1, total);
}
