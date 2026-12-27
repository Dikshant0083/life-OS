import { localDate } from '@/theme/tokens';

const QUOTES = [
  'Start small. Small still counts.',
  'You do not need a perfect day, just one good hour.',
  'Finish one thing before you open the next.',
  'The task you keep avoiding is usually shorter than the worry.',
  'A calm morning is built the night before.',
  'Done today is better than perfect someday.',
  'Rest is part of the plan, not a break from it.',
  'Your future self is counting on ten minutes from you.',
  'Say no to one thing today and mean it.',
  'Progress is quiet. Keep going anyway.',
  'Save a little before you spend a little.',
  'One honest step beats ten planned ones.',
  'You have handled hard days before. This one is no different.',
  'Make it easy to begin and the rest will follow.',
  'What you repeat is what you become.',
  'Clear your mind by writing it down.',
  'A short walk can fix a long afternoon.',
  'Be on time for your own goals too.',
  'Slow is fine. Stopped is the only problem.',
  'Call someone you have been meaning to call.',
  'Let today be lighter than yesterday.',
  'Focus is choosing what to leave out.',
  'Good habits feel boring right before they work.',
  'You can restart your day at any hour.',
  'Drink water, then decide.',
  'Courage is often just opening the first page.',
  'Spend your best hour on your own work.',
  'Little by little, the bills, the books and the big dreams get done.',
  'Plan the day, then be kind to yourself when it changes.',
  'The view is worth it. Keep climbing.',
  'Be proud of what you finished, not only of what is left.',
];

/** The same line all day, a new one each local day. */
export function quoteOfTheDay(iso = localDate()): string {
  return QUOTES[(Date.parse(iso) / 86_400_000) % QUOTES.length]; // a bare date parses as UTC midnight, so this is whole days
}
