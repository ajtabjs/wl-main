// Study Dive credit packs. 1 credit = one file up to 50 pages and 30 questions.
export const PAGES_PER_CREDIT = 50;
export const MINI_PAGES = 10;
export const MINI_QUESTIONS = 10;
export const creditsFor = pages => Math.max(1, Math.ceil((pages || 1) / PAGES_PER_CREDIT));
export const PACKS = [
  { id: 'starter', name: 'Starter', price: 499, credits: 8, blurb: '1 book or 8 handouts' },
  { id: 'standard', name: 'Standard', price: 999, credits: 20, blurb: 'about 3 books · enough for one final', best: true },
  { id: 'semester', name: 'Semester', price: 2499, credits: 60, blurb: 'about 10 books · a whole semester' },
  { id: 'mega', name: 'Mega', price: 4999, credits: 150, blurb: 'about 25 books · study groups and teachers' },
];
export const dollars = cents => '$' + (cents / 100).toFixed(2);
