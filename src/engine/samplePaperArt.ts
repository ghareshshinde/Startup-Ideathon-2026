/** The sample papers, drawn as SVG so the page can show, photograph and print them without image files. */
const PAPER = { fd: '#f3efe0', bond: '#eef0e4', shares: '#f1e6cf', passbook: '#eef3f6', note: '#fbf8ee', bill: '#ffffff' } as const;
type Id = keyof typeof PAPER;
const t = (x: number, y: number, s: string, size = 22, o = '') => `<text x="${x}" y="${y}" font-size="${size}" ${o}>${s}</text>`;
const row = (y: number, a: string, b: string) => t(70, y, a, 21, 'fill="#5a5648"') + t(400, y, b, 23, 'font-weight="600"') + `<path d="M400 ${y + 9}H830" stroke="#b9b39c" stroke-dasharray="2 5"/>`;
const serif = 'font-family="Georgia, \'Times New Roman\', serif"';
const mono = 'font-family="\'Courier New\', monospace"';
const hand = 'font-family="\'Segoe Print\', \'Bradley Hand\', \'Comic Sans MS\', cursive"';

const ART: Record<Id, string> = {
  fd: `<g ${serif} fill="#22301f"><rect x="28" y="28" width="844" height="584" fill="none" stroke="#3d5a3a" stroke-width="3"/><rect x="38" y="38" width="824" height="564" fill="none" stroke="#3d5a3a"/>
    ${t(450, 100, 'HARBOUR BANK', 40, 'text-anchor="middle" font-weight="700" letter-spacing="3"')}${t(450, 138, 'Fixed Deposit Receipt', 24, 'text-anchor="middle" font-style="italic"')}
    ${t(830, 178, 'Receipt no. XX7714', 18, 'text-anchor="end"')}
    ${row(228, 'Deposited by', 'Mr Rajesh Sharma')}${row(280, 'Principal', 'Rs 2,00,000')}${row(332, 'Date of deposit', '12/03/2021')}${row(384, 'Maturity date', '12/03/2024')}${row(436, 'Maturity value', 'Rs 2,44,478')}
    ${t(70, 488, 'Nominee', 21, 'fill="#5a5648"')}<path d="M400 497H830" stroke="#b9b39c" stroke-dasharray="2 5"/>
    ${t(70, 570, 'Present this receipt at the branch on maturity.', 17)}<path d="M620 560c30-34 44 18 66-10s30 16 70-14 34 12 60 2" fill="none" stroke="#2c3c8a" stroke-width="3"/>${t(720, 590, 'Manager', 15, 'text-anchor="middle"')}</g>`,
  bond: `<g ${serif} fill="#2a2340"><rect x="28" y="28" width="844" height="584" fill="none" stroke="#54407e" stroke-width="8"/>
    ${t(450, 104, 'Evergreen Life', 44, 'text-anchor="middle" font-weight="700"')}${t(450, 142, 'Policy Bond', 24, 'text-anchor="middle" font-style="italic"')}
    ${t(820, 182, 'Policy no. XX2208', 18, 'text-anchor="end"')}
    ${row(236, 'Life assured', 'Mr Rajesh Sharma')}${row(290, 'Sum assured', 'Rs 3,00,000')}${row(344, 'Date of commencement', '10 January 2007')}${row(398, 'Date of maturity', '10 January 2027')}${row(452, 'Amount payable on maturity', 'Rs 4,12,500')}${row(506, 'Nominee', 'Mrs Sunita Sharma')}
    ${t(450, 572, 'The original bond must be returned with the claim.', 17, 'text-anchor="middle"')}</g>`,
  shares: `<g ${serif} fill="#3b2c17"><rect x="26" y="26" width="848" height="588" fill="none" stroke="#9a7434" stroke-width="12" stroke-dasharray="14 5"/><rect x="48" y="48" width="804" height="544" fill="none" stroke="#9a7434" stroke-width="2"/>
    ${t(450, 112, 'DECCAN COTTON MILLS LTD', 36, 'text-anchor="middle" font-weight="700" letter-spacing="2"')}${t(450, 152, 'Equity Share Certificate', 25, 'text-anchor="middle" font-style="italic"')}
    ${t(90, 206, 'Certificate no. XX0386', 18)}${t(810, 206, '22 July 1994', 18, 'text-anchor="end"')}
    ${t(450, 280, 'This is to certify that', 21, 'text-anchor="middle"')}${t(450, 330, 'Mr Ramnath Sharma', 34, 'text-anchor="middle" font-weight="700"')}${t(450, 378, 'is the registered holder of', 21, 'text-anchor="middle"')}
    ${t(450, 428, 'One hundred (100) equity shares', 30, 'text-anchor="middle" font-weight="700"')}${t(450, 466, 'of Rs 10 each, fully paid', 21, 'text-anchor="middle"')}
    <circle cx="170" cy="520" r="42" fill="#b5462f" opacity=".85"/><circle cx="170" cy="520" r="30" fill="none" stroke="#f1e6cf" stroke-width="2"/><path d="M560 530c24-30 40 14 60-8s36 14 60-12 40 10 66 0" fill="none" stroke="#2c3c8a" stroke-width="3"/>${t(660, 562, 'Director', 16, 'text-anchor="middle"')}</g>`,
  passbook: `<g ${mono} fill="#1d3446"><rect x="0" y="0" width="900" height="96" fill="#24597c"/><text x="50" y="62" font-size="34" fill="#fff" font-weight="700">NORTHGATE BANK</text><text x="850" y="62" font-size="20" fill="#fff" text-anchor="end">Savings passbook</text>
    ${t(50, 146, 'Name: Mrs Sunita Sharma', 22, 'font-weight="700"')}${t(850, 146, 'A/c: XXXXXX5530', 20, 'text-anchor="end"')}
    <path d="M50 176H850M50 222H850M50 560H850M50 176V560M230 176V560M510 176V560M680 176V560M850 176V560" stroke="#8fa9ba" fill="none"/>
    ${t(66, 207, 'Date', 19)}${t(246, 207, 'Details', 19)}${t(664, 207, 'Amount', 19, 'text-anchor="end"')}${t(836, 207, 'Balance', 19, 'text-anchor="end"')}
    ${[['11/03/2019', 'BY CASH', '10,000.00 Cr', '31,480.00'], ['30/06/2019', 'INTEREST', '412.00 Cr', '31,892.00'], ['02/07/2019', 'BY CHEQUE', '8,000.00 Cr', '39,892.00'], ['14/08/2019', 'ATM WDL', '2,000.00 Dr', '37,892.00'], ['21/08/2019', 'BY CASH', '520.00 Cr', '38,412.00']].map((r, i) => t(66, 262 + i * 56, r[0], 20) + t(246, 262 + i * 56, r[1], 20) + t(664, 262 + i * 56, r[2], 19, 'text-anchor="end"') + t(836, 262 + i * 56, r[3], 20, 'text-anchor="end"')).join('')}</g>`,
  note: `<g ${hand} fill="#23367d"><path d="${Array.from({ length: 10 }, (_, i) => `M0 ${120 + i * 54}H900`).join('')}" stroke="#c9d6ea" stroke-width="2"/><path d="M110 0V640" stroke="#e7a7a7" stroke-width="2"/>
    ${t(150, 160, '3 June 2025', 30)}${t(150, 268, 'Gave Ravi Rs 50,000', 44)}${t(150, 340, 'for his shop.', 38)}${t(150, 430, 'He will return by Diwali,', 38)}${t(150, 484, '8 Nov 2026.', 38)}${t(560, 580, 'Rajesh Sharma', 36)}</g>`,
  bill: `<g font-family="Arial, Helvetica, sans-serif" fill="#1b1b1b"><rect width="900" height="110" fill="#f0b429"/><text x="50" y="70" font-size="38" font-weight="700">City Power</text><text x="850" y="68" font-size="22" text-anchor="end">Electricity bill, November 2026</text>
    ${t(50, 170, 'Mr Rajesh Sharma', 24, 'font-weight="700"')}${t(50, 202, 'Consumer no. XXXXXX7788', 19)}
    ${t(50, 290, 'Units used', 21)}${t(850, 290, '412', 21, 'text-anchor="end"')}${t(50, 334, 'Energy charges', 21)}${t(850, 334, '2,884.00', 21, 'text-anchor="end"')}${t(50, 378, 'Fixed charges and duty', 21)}${t(850, 378, '356.00', 21, 'text-anchor="end"')}
    <rect x="50" y="420" width="800" height="150" rx="10" fill="#fdf3d6"/>${t(80, 478, 'Amount due', 22)}${t(80, 534, 'Rs 3,240', 42, 'font-weight="700"')}${t(820, 478, 'Due date', 22, 'text-anchor="end"')}${t(820, 530, '24 Dec 2026', 32, 'text-anchor="end" font-weight="700"')}</g>`,
};
export const paperSvg = (id: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 640" width="900" height="640"><rect width="900" height="640" fill="${PAPER[id as Id]}"/>${ART[id as Id]}</svg>`;
export const paperUrl = (id: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(paperSvg(id))}`;
