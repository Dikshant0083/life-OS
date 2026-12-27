import type { ExpenseResponse } from '../types/api';

export interface BankPayment {
  direction: ExpenseResponse['direction'];
  amount: number;
  category: ExpenseResponse['category'];
  note?: string;
  /** The same for every copy of one payment */
  sourceRef: string;
}

// Messages that name an amount and an account, but where no money moved
const NOT_A_PAYMENT =
  /\botp\s+(?:is|for)|\bis\s+(?:your\s+|the\s+)?(?:otp|one.time)|will be (?:auto.?)?(?:debited|credited|deducted)|\bto be debited|\brequest(?:ed|ing)?\b[^.]{0,30}(?:money|payment|rs|inr|₹)|has requested|collect request|\bdeclined\b|\bfailed\b|unsuccessful|could not be|\bis due\b|\bdue (?:on|date|by)\b|(?:min|total)\w*\s+(?:amt|amount)\s+due|pre.?approved|\beligible\b|statement (?:is|for)/i;
// A masked account or card number: only banks write these
const ACCOUNT = /\b(?:a\/?c|acct|account|card)\b[^a-z0-9]*(?:(?:no|number|ending|with|in)\b[^a-z0-9]*)*[x*.\s]*\d{3,}/i;
const SPENT = /\b(?:debited|sent|spent|paid|withdrawn|transferred|deducted|purchase)\b/i;
const RECEIVED = /\b(?:credited|received|deposited|refunded)\b/i;
const NUMBER = '([\\d,]+(?:\\.\\d{1,2})?)';
const AMOUNTS = [
  new RegExp(`\\b(?:debited|credited|sent|spent|paid|withdrawn|received|transferred|deposited)\\b\\s*(?:by|for|with|of)?\\s*(?:rs\\.?|inr|₹)?\\s*${NUMBER}`, 'i'),
  new RegExp(`(?<!(?:bal|balance|limit|lmt)[^\\d]{0,12})(?:\\brs\\.?|\\binr|₹)\\s*${NUMBER}`, 'i'),
];
const END = '(?=\\s*(?:\\s(?:on|ref|refno|via|upi|dated?|for|not|avl|if|info)\\b|[;,(]|\\.(?:\\s|$|upi)|-\\s*sbi|$))';
const PAID_TO = [
  /;\s*([a-z][^;.]*?)\s+credited\b/i,
  /\bUPI\/\w+\/\d{12}\/([^/]+?)(?=\s+(?:not|sms|-)|\/|$)/i,
  new RegExp(`\\b(?:trf |transfer(?:red)? )?to\\s+(?:vpa\\s+)?([a-z][^\\n]*?)${END}`, 'i'),
  new RegExp(`\\bat\\s+([a-z][^\\n]*?)${END}`, 'i'),
];
const PAID_BY = [new RegExp(`\\b(?:from|by)\\s+(?:vpa\\s+)?(?!rs\\b|inr\\b|a\\/c)([a-z][^\\n]*?)${END}`, 'i')];
const NOT_A_NAME = /^(?:block|report|dispute|know|stop|your|you|a\/?c|ac\b|acct|account|bank|upi$|u$)/i;

const CATEGORIES: [RegExp, BankPayment['category']][] = [
  [/zomato|swiggy|restaurant|cafe|hotel|pizza|domino|mcdonald|kfc|bakery|dhaba|foods?\b/i, 'FOOD'],
  [/blinkit|zepto|bigbasket|dmart|grocer|kirana|jiomart|supermarket|instamart/i, 'GROCERIES'],
  [/uber|ola\b|rapido|irctc|redbus|metro|petrol|fuel|indigo|makemytrip|fastag/i, 'TRAVEL'],
  [/amazon|flipkart|myntra|ajio|meesho|nykaa|mart\b|store/i, 'SHOPPING'],
  [/airtel|jio|vodafone|electricity|bescom|recharge|broadband|gas\b|billdesk/i, 'BILLS'],
  [/pharm|medic|hospital|clinic|apollo|1mg|netmeds/i, 'HEALTH'],
  [/netflix|hotstar|spotify|bookmyshow|pvr|inox|prime video/i, 'ENTERTAINMENT'],
  [/school|college|university|academy|udemy/i, 'EDUCATION'],
];

/** Reads a payment out of a bank message. Null for anything else: OTPs, offers, reminders, personal messages. */
export function parseBankSms(sms: { from: string; text: string; date: number }): BankPayment | null {
  if (!/[a-z]{3}/i.test(sms.from)) return null; // banks send from a name such as VM-HDFCBK, people from a number
  const text = sms.text.replace(/\s+/g, ' ').trim();
  if (NOT_A_PAYMENT.test(text) || !ACCOUNT.test(text)) return null;

  const spentAt = text.search(SPENT);
  const receivedAt = text.search(RECEIVED);
  if (spentAt < 0 && receivedAt < 0) return null;
  const spent = receivedAt < 0 || (spentAt >= 0 && spentAt < receivedAt);
  if (!spent && /credit card/i.test(text)) return null; // paying the card bill moves your own money

  const amountText = AMOUNTS.map((r) => r.exec(text)?.[1]).find(Boolean);
  const amount = Number(amountText?.replace(/,/g, ''));
  if (!(amount > 0)) return null;

  const name = (spent ? PAID_TO : PAID_BY)
    .map((r) => r.exec(text)?.[1].replace(/[\s.-]+$/, ''))
    .find((n) => n && !NOT_A_NAME.test(n));
  const note = name?.slice(0, 60) ?? (/\b(?:atm|withdrawn)\b/i.test(text) ? 'Cash withdrawal' : undefined);
  // Nothing but separators may stand before the number: "SMS BLOCK UPI to 919951860002" is a helpline, the same in every message
  const ref = /(?:ref|utr|rrn|upi|imps|neft|txn)(?:[\s.:#/-]|no\b|num\w*|id\b|ref\b|is\b|p2[am])*(\d{12})\b/i.exec(text)?.[1];
  return {
    direction: spent ? 'SPENT' : 'RECEIVED',
    amount,
    category: spent
      ? (CATEGORIES.find(([r]) => r.test(note ?? ''))?.[1] ?? 'OTHER')
      : /salary/i.test(text) ? 'SALARY' : /refund|revers/i.test(text) ? 'REFUND' : 'TRANSFER',
    note,
    sourceRef: `${spent ? 'S' : 'R'}:${ref ?? `${sms.date}:${amount}`}`,
  };
}
