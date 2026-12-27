// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBankSms } from './bankSms.ts';

const read = (text, from = 'VM-HDFCBK') => {
  const p = parseBankSms({ from, text, date: 1 });
  return p && [p.direction, p.amount, p.note, p.category, p.sourceRef];
};

test('reads payments from common bank formats', () => {
  const cases = [
    ['Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo ZOMATO\nOn 12/12/26\nRef 634512345678\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808', ['SPENT', 250, 'ZOMATO', 'FOOD', 'S:634512345678']],
    ['Dear UPI user A/C X1234 debited by 1250.0 on date 12Dec26 trf to RAVI KUMAR Refno 634512345678. If not u? call 1800111109. -SBI', ['SPENT', 1250, 'RAVI KUMAR', 'OTHER', 'S:634512345678']],
    ['ICICI Bank Acct XX123 debited for Rs 1,250.50 on 12-Dec-26; BLINKIT credited. UPI:634512345678. Call 18002662 for dispute.', ['SPENT', 1250.5, 'BLINKIT', 'GROCERIES', 'S:634512345678']],
    ['INR 80.00 debited\nA/c no. XX1234\n12-12-26, 10:11:12\nUPI/P2M/634512345678/UBER INDIA\nNot you? SMS BLOCKUPI Cust ID to 919951860002\nAxis Bank', ['SPENT', 80, 'UBER INDIA', 'TRAVEL', 'S:634512345678']],
    ['Sent Rs.99.00 from Kotak Bank AC X1234 to airtel@ybl on 12-12-26.UPI Ref 634512345678. Not you, https://kotak.com/x', ['SPENT', 99, 'airtel@ybl', 'BILLS', 'S:634512345678']],
    ['Rs.500.00 credited to HDFC Bank A/c XX1234 on 12-12-26 from VPA ravi@okaxis (UPI 634512345678)', ['RECEIVED', 500, 'ravi@okaxis', 'TRANSFER', 'R:634512345678']],
    ['Dear SBI User, your A/c X1234-credited by Rs.500 on 12Dec26 transfer from ASHA RAO Ref No 634512345678 -SBI', ['RECEIVED', 500, 'ASHA RAO', 'TRANSFER', 'R:634512345678']],
    ['Rs.2000 withdrawn from A/c XX1234 at SBI ATM on 12-12-26. Avl Bal Rs.10,500.00', ['SPENT', 2000, 'SBI ATM', 'OTHER', 'S:1:2000']],
    ['Avl Bal Rs.10,500.00. A/c XX1234 debited with INR 40.00 on 12-12-26', ['SPENT', 40, undefined, 'OTHER', 'S:1:40']],
    ['INR 45,000.00 credited to A/c XX1234 on 01-12-26. Info: SALARY DEC', ['RECEIVED', 45000, undefined, 'SALARY', 'R:1:45000']],
    ['Rs.649 spent on HDFC Bank Card x1234 at NETFLIX on 2026-12-12:10:11:12. Avl Lmt Rs.90,000', ['SPENT', 649, 'NETFLIX', 'ENTERTAINMENT', 'S:1:649']],
  ];
  for (const [text, expected] of cases) assert.deepEqual(read(text), expected, text);
});

test('a helpline number is not a payment reference', () => {
  assert.equal(read('INR 40.00 debited A/c no. XX1234 12-12-26 at CAFE. Not you? SMS BLOCK UPI to 919951860002')[4], 'S:1:40');
});

test('ignores everything that is not a payment', () => {
  for (const text of [
    '482913 is your OTP for txn of Rs.500.00 on HDFC Bank Card XX1234. Do not share.',
    'Rs.649 will be debited from A/c XX1234 on 15-12-26 for NETFLIX mandate',
    'RAVI has requested Rs.500 from your A/c XX1234. Approve in the app',
    'UPI txn of Rs.500 from A/c XX1234 failed. Any amount debited will be returned',
    'Your credit card XX1234 bill of Rs.5,000 is due on 15-12-26',
    'Payment of Rs.5000 received on your credit card XX1234. Thank you',
    'You are eligible for a loan of Rs.5,00,000. A/c XX1234',
    'Payment of Rs.299 received for your Airtel mobile. Thank you',
  ]) assert.equal(read(text), null, text);
  assert.equal(read('Rs.500 credited to your A/c XX1234', '+919812345678'), null);
});
