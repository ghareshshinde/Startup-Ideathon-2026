import type { InboxMessage } from '../types/money';

function shift(baseISO: string, days: number): string {
  const d = new Date(`${baseISO}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Synthetic raw messages for the Sharma family. Mock IDs are included so masking shows. */
export const FAMILY_MESSAGES: InboxMessage[] = [
  {
    id: 'fam-rohan-edu', memberId: 'rohan', senderKind: 'bank',
    senderEn: 'SBI Education Loan', senderHi: 'SBI एजुकेशन लोन',
    previewEn: 'EMI Rs 6,800 for Rohan Sharma will be debited from SBI...', previewHi: 'रोहन शर्मा का EMI ₹6,800 SBI से कटेगा...',
    timeEn: '1h', timeHi: '1 घं',
    buildText: (t) => `From: SBI Loans. Dear Rohan Sharma, EMI of Rs 6,800 for Education Loan A/c 38291047561 will be debited from SBI A/c XXXX0917 on ${shift(t, 4)}. Keep sufficient balance. Call 1800 1234 / +91 98100 45213.`,
  },
  {
    id: 'fam-rohan-fee', memberId: 'rohan', senderKind: 'bank',
    senderEn: 'University Fees', senderHi: 'यूनिवर्सिटी फीस',
    previewEn: 'Semester fee Rs 48,000 due, late fee Rs 500 per day...', previewHi: 'सेमेस्टर फीस ₹48,000 देय, लेट फीस ₹500 प्रतिदिन...',
    timeEn: '3h', timeHi: '3 घं',
    buildText: (t) => `From: Accounts Office. Rohan Sharma (Roll 21CS1043): semester fee Rs 48,000 is payable by ${shift(t, 10)}. Late fee Rs 500 per day after the due date. Contact fees@univ.example.in.`,
  },
  {
    id: 'fam-aarav-salary', memberId: 'aarav', senderKind: 'bank',
    senderEn: 'Infosys Payroll', senderHi: 'इन्फोसिस पेरोल',
    previewEn: 'Salary Rs 1,12,000 will be credited to HDFC...', previewHi: 'वेतन ₹1,12,000 HDFC में जमा होगा...',
    timeEn: '2h', timeHi: '2 घं',
    buildText: (t) => `From: Infosys Payroll. Aarav Sharma (PAN AKRPS7712K), your salary of Rs 1,12,000 will be credited into HDFC A/c 50100234894821 on ${shift(t, 6)}.`,
  },
  {
    id: 'fam-aarav-ott', memberId: 'aarav', senderKind: 'card',
    senderEn: 'Netflix and Spotify', senderHi: 'नेटफ्लिक्स और स्पॉटिफ़ाई',
    previewEn: 'Subscriptions Rs 768 renew on your card...', previewHi: 'सब्सक्रिप्शन ₹768 कार्ड से रिन्यू होंगे...',
    timeEn: '6h', timeHi: '6 घं',
    buildText: (t) => `From: Subscriptions. Aarav, Netflix and Spotify subscription Rs 768 will renew on card 4532 8910 2234 6789 on ${shift(t, 20)}.`,
  },
  {
    id: 'fam-priya-society', memberId: 'priya', senderKind: 'bank',
    senderEn: 'Society office', senderHi: 'सोसाइटी ऑफिस',
    previewEn: 'Maintenance Rs 3,500 due. रखरखाव शुल्क देय...', previewHi: 'रखरखाव ₹3,500 देय...',
    timeEn: '4h', timeHi: '4 घं',
    buildText: (t) => `From: Society Office. Priya Sharma, Flat B-704: maintenance Rs 3,500 due by ${shift(t, 10)}. रखरखाव शुल्क समय पर जमा करें। Pay from Axis A/c 914010023487702.`,
  },
  {
    id: 'fam-priya-ppf', memberId: 'priya', senderKind: 'fund',
    senderEn: 'PPF reminder', senderHi: 'PPF रिमाइंडर',
    previewEn: 'PPF deposit Rs 12,500 to keep the account active...', previewHi: 'खाता चालू रखने के लिए PPF ₹12,500...',
    timeEn: '1d', timeHi: '1 दि',
    buildText: (t) => `From: Axis Bank. Priya Sharma, deposit Rs 12,500 into PPF A/c 92010045671 by ${shift(t, 25)} to keep your yearly plan on track.`,
  },
  {
    id: 'fam-rajesh-power', memberId: 'rajesh', senderKind: 'bank',
    senderEn: 'BSES Electricity', senderHi: 'BSES बिजली',
    previewEn: 'Bill Rs 3,210, disconnection notice...', previewHi: 'बिल ₹3,210, कनेक्शन कटने का नोटिस...',
    timeEn: '30m', timeHi: '30 मि',
    buildText: (t) => `From: BSES. Rajesh Sharma, CA No 150078823411: electricity bill Rs 3,210 is overdue. Pay by ${shift(t, 2)} to avoid disconnection. Pay from SBI A/c XXXX0917.`,
  },
  {
    id: 'fam-rajesh-fd', memberId: 'rajesh', senderKind: 'bank',
    senderEn: 'SBI Fixed Deposit', senderHi: 'SBI फिक्स्ड डिपॉज़िट',
    previewEn: 'FD Rs 5,00,000 matures soon...', previewHi: 'FD ₹5,00,000 जल्द मैच्योर होगी...',
    timeEn: '8h', timeHi: '8 घं',
    buildText: (t) => `From: SBI. Dear Rajesh Sharma, your FD A/c 40128876534 of Rs 5,00,000 matures on ${shift(t, 21)} and will be credited to SBI A/c XXXX0917.`,
  },
  {
    id: 'fam-rajesh-car', memberId: 'rajesh', senderKind: 'insurance',
    senderEn: 'Car insurance', senderHi: 'कार बीमा',
    previewEn: 'आपकी कार बीमा पॉलिसी ₹12,480 रिन्यू करें...', previewHi: 'आपकी कार बीमा पॉलिसी ₹12,480 रिन्यू करें...',
    timeEn: '1d', timeHi: '1 दि',
    buildText: (t) => `From: Car Insurance. प्रिय Rajesh Sharma, आपकी कार बीमा पॉलिसी DL3C AB 4521 का प्रीमियम Rs 12,480 है, पॉलिसी ${shift(t, 9)} को समाप्त होगी। renewal premium due.`,
  },
  {
    id: 'fam-sunita-health', memberId: 'sunita', senderKind: 'insurance',
    senderEn: 'Star Health', senderHi: 'स्टार हेल्थ',
    previewEn: 'Senior citizen cover renewal Rs 41,560 from ICICI...', previewHi: 'सीनियर सिटीजन कवर रिन्यूअल ₹41,560 ICICI से...',
    timeEn: '5h', timeHi: '5 घं',
    buildText: (t) => `From: Star Health. Sunita Sharma, Senior Citizen Red Carpet policy 33445566778899 renewal premium Rs 41,560 due on ${shift(t, 14)} via ICICI A/c 0004015583310.`,
  },
  {
    id: 'fam-sunita-bajaj', memberId: 'sunita', senderKind: 'bank',
    senderEn: 'Bajaj Finserv', senderHi: 'बजाज फिनसर्व',
    previewEn: 'EMI Rs 3,499 was not paid from ICICI...', previewHi: 'EMI ₹3,499 ICICI से नहीं कटी...',
    timeEn: '2d', timeHi: '2 दि',
    buildText: (t) => `From: Bajaj Finserv. Sunita Sharma, EMI of Rs 3,499 for loan 4BF91827 could not be debited from ICICI A/c 0004015583310 on ${shift(t, -1)}. Charges apply. Pay by ${shift(t, 3)}.`,
  },
];
