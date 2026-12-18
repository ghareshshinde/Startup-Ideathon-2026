import {
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings.ts';
import {
  evaluateHouseholdMoney,
  getTodayISO,
  memberInvolvesItem,
} from './moneyBrain.ts';
import type {
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  HouseholdSnapshot,
  MoneyItem,
} from '../types/money.ts';

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function getFriendlyAccountName(
  account: FamilyAccount,
  members: FamilyMember[]
): string {
  const holder = members.find((m) => m.id === account.holderId);
  const holderShort = holder ? holder.shortLabelEn : 'Family';
  return `${holderShort}'s ${account.bank}`;
}

function accountHasNominee(account: FamilyAccount): boolean {
  if (Array.isArray(account.nominees) && account.nominees.length > 0) {
    return true;
  }
  return typeof account.nominee === 'string' && account.nominee.trim().length > 0;
}

function parseRupeeValue(raw: string | number | null | undefined): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[₹,\s]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return Math.round(parsed);
  }
  return 0;
}

export function findMemberByQuery(
  query: string,
  members: FamilyMember[]
): FamilyMember | null {
  const q = norm(query);
  if (!q) return null;

  const aliases: Record<string, string[]> = {
    aarav: ['aarav', 'self', 'me', 'my', 'you', 'आरव', 'मेरा', 'खुद'],
    priya: ['priya', 'spouse', 'wife', 'प्रिया', 'पत्नी'],
    rajesh: ['rajesh', 'papa', 'father', 'dad', 'पापा', 'पिता', 'राजेश'],
    sunita: ['sunita', 'mummy', 'mother', 'mom', 'मम्मी', 'माँ', 'माता', 'सुनीता'],
    rohan: ['rohan', 'son', 'child', 'student', 'रोहन', 'बेटा'],
    alex: ['arjun', 'alex', 'self', 'me', 'my', 'you', 'अर्जुन', 'मेरा'],
    maria: ['sunita', 'mom', 'mother', 'mummy', 'maria', 'माँ', 'मम्मी', 'सुनीता'],
    david: ['rajesh', 'dad', 'father', 'papa', 'david', 'पापा', 'पिता', 'राजेश'],
    sam: ['riya', 'sister', 'sam', 'college', 'रिया', 'बहन'],
  };

  for (const member of members) {
    if (
      norm(member.id) === q ||
      norm(member.name) === q ||
      norm(member.shortLabelEn) === q ||
      norm(member.shortLabelHi) === q ||
      norm(member.shortLabelEn).includes(q)
    ) {
      return member;
    }
    const list = aliases[member.id] ?? [];
    if (list.some((alias) => q.includes(alias) || alias.includes(q))) {
      return member;
    }
  }
  return null;
}

export function findAccountByQuery(
  query: string,
  accounts: FamilyAccount[],
  members: FamilyMember[]
): FamilyAccount | null {
  const q = norm(query);
  if (!q) return null;

  // 1. Match by id or bank + holder combined
  for (const acc of accounts) {
    const holder = members.find((m) => m.id === acc.holderId);
    const friendly = norm(getFriendlyAccountName(acc, members));
    const bank = norm(acc.bank);
    const last4 = norm(acc.last4);
    const holderName = holder ? norm(holder.name) : '';
    const holderShort = holder ? norm(holder.shortLabelEn) : '';

    if (norm(acc.id) === q || friendly === q) {
      return acc;
    }
    if (last4 && q.includes(last4)) {
      return acc;
    }
    if (q.includes(bank) && (q.includes(holderName) || q.includes(holderShort))) {
      return acc;
    }
  }

  // 2. Match by bank name alone (all 4 Sharma accounts are distinct banks)
  for (const acc of accounts) {
    if (q.includes(norm(acc.bank)) || norm(acc.bank).includes(q)) {
      return acc;
    }
  }

  // 3. Match by holder query
  const member = findMemberByQuery(q, members);
  if (member) {
    return accounts.find((a) => a.holderId === member.id) ?? null;
  }

  return null;
}

function serializeEvaluatedItem(
  ev: EvaluatedMoneyItem,
  members: FamilyMember[],
  accounts: FamilyAccount[]
) {
  const owner = members.find((m) => m.id === ev.item.ownerMemberId);
  const account = ev.item.accountId
    ? accounts.find((a) => a.id === ev.item.accountId)
    : null;
  const fromAcc = ev.transferSuggestion
    ? accounts.find((a) => a.id === ev.transferSuggestion?.fromAccountId)
    : null;
  const toAcc = ev.transferSuggestion
    ? accounts.find((a) => a.id === ev.transferSuggestion?.toAccountId)
    : null;

  const primaryAmount =
    ev.item.category === 'Insurance' && ev.item.premium !== undefined
      ? ev.item.premium
      : ev.item.category === 'Investment' && ev.item.currentValue !== undefined
      ? ev.item.currentValue
      : ev.item.category === 'Liability' && ev.item.outstanding !== undefined
      ? ev.item.outstanding
      : ev.item.amount;

  return {
    id: ev.item.id,
    title: ev.displayTitle,
    name: ev.item.name,
    provider: ev.item.provider,
    category: ev.item.category,
    ownerName: owner ? `${owner.name} (${owner.shortLabelEn})` : ev.item.owner,
    accountLabel: account ? getFriendlyAccountName(account, members) : 'Unassigned',
    amount: primaryAmount,
    amountFormatted: formatINR(primaryAmount),
    date: ev.item.date,
    dateFormatted: formatShortDate(ev.item.date, 'en'),
    weekday: formatWeekdayShort(ev.item.date, 'en'),
    daysFromToday: ev.daysFromToday,
    status: ev.status,
    isPaid: Boolean(ev.item.isPaid),
    failed: Boolean(ev.item.failed),
    autoDebit: Boolean(ev.item.autoDebit),
    riskDetail: ev.riskDetail,
    actionLine: ev.actionLine,
    suggestedTransfer: ev.transferSuggestion
      ? {
          fromAccount: fromAcc
            ? getFriendlyAccountName(fromAcc, members)
            : ev.transferSuggestion.fromAccountId,
          toAccount: toAcc
            ? getFriendlyAccountName(toAcc, members)
            : ev.transferSuggestion.toAccountId,
          amount: ev.transferSuggestion.amount,
          amountFormatted: formatINR(ev.transferSuggestion.amount),
          byDate: ev.transferSuggestion.byDate,
          byWeekday: formatWeekdayShort(ev.transferSuggestion.byDate, 'en'),
        }
      : null,
  };
}

export function createHouseholdToolExecutor(snapshot: HouseholdSnapshot) {
  const members = Array.isArray(snapshot.members) ? snapshot.members : [];
  const accounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];
  const items = Array.isArray(snapshot.items) ? snapshot.items : [];
  const todayISO = snapshot.todayISO || getTodayISO();
  const evalLanguage = snapshot.language === 'hi' ? 'hi' : 'en';

  const { evaluated, summary } = evaluateHouseholdMoney(
    items,
    members,
    accounts,
    evalLanguage,
    todayISO
  );

  function list_papers() {
    const rawPapers = Array.isArray(snapshot.papers) ? snapshot.papers : [];
    const serialized = rawPapers.slice(0, 20).map((p) => {
      const amount = p.amount === null ? 0 : parseRupeeValue(p.amount);
      const needsCheck = p.check === true || /check/i.test(String(p.state ?? ''));
      const worth =
        typeof p.worth === 'number' && Number.isFinite(p.worth)
          ? Math.round(p.worth)
          : /out/i.test(String(p.state ?? ''))
          ? -amount
          : amount;
      return {
        title: String(p.title ?? '').trim(),
        holder: p.holder ? String(p.holder).trim() : null,
        amount: p.amount === null ? null : amount,
        amountFormatted: p.amount === null ? null : formatINR(amount),
        worth,
        worthFormatted: formatINR(worth),
        needsCheck,
        state: String(p.state ?? (needsCheck ? 'check this' : 'kept')),
        say: String(p.say ?? ''),
        next: String(p.next ?? ''),
      };
    });

    const toCheckPapers = serialized.filter((p) => p.needsCheck);
    const toCheckTotal = toCheckPapers.reduce((acc, p) => acc + (p.amount ?? 0), 0);
    const addedNetWorth = serialized.reduce((acc, p) => acc + p.worth, 0);
    const netWorthWithPapers = summary.netWorth + addedNetWorth;

    return {
      count: serialized.length,
      toCheckCount: toCheckPapers.length,
      toCheckTotal,
      toCheckTotalFormatted: formatINR(toCheckTotal),
      addedNetWorth,
      addedNetWorthFormatted: formatINR(addedNetWorth),
      baseNetWorth: summary.netWorth,
      baseNetWorthFormatted: formatINR(summary.netWorth),
      netWorthWithPapers,
      netWorthWithPapersFormatted: formatINR(netWorthWithPapers),
      papers: serialized,
    };
  }

  function get_overview() {
    const worstAcc = summary.worstAccountId
      ? accounts.find((a) => a.id === summary.worstAccountId)
      : null;

    const topRisks = evaluated
      .filter((ev) => ev.status === 'at_risk')
      .slice(0, 3)
      .map((ev) => serializeEvaluatedItem(ev, members, accounts));

    const accountOverviews = accounts.map((acc) => {
      const accSummary = summary.accountSummaries[acc.id];
      const holder = members.find((m) => m.id === acc.holderId);
      const nomineeMissing = !accountHasNominee(acc);
      return {
        accountLabel: getFriendlyAccountName(acc, members),
        holderName: holder ? holder.name : acc.holderId,
        bank: acc.bank,
        balance: acc.balance,
        balanceFormatted: formatINR(acc.balance),
        nomineeMissing,
        lowestBalance30d: accSummary ? accSummary.lowestBalance30d : acc.balance,
        lowestBalance30dFormatted: formatINR(
          accSummary ? accSummary.lowestBalance30d : acc.balance
        ),
        lowestDate: accSummary ? accSummary.lowestBalanceDate30d : todayISO,
        shortfallAmount: accSummary ? accSummary.shortfallAmount : 0,
        shortfallFormatted: formatINR(
          accSummary ? accSummary.shortfallAmount : 0
        ),
      };
    });

    const accountsWithoutNominee = accountOverviews
      .filter((a) => a.nomineeMissing)
      .map((a) => ({
        accountLabel: a.accountLabel,
        holderName: a.holderName,
        bank: a.bank,
        balance: a.balance,
        balanceFormatted: a.balanceFormatted,
        nextStep: `Add a nominee on ${a.accountLabel}`,
      }));

    const paperSummary = list_papers();
    const totalOwned = summary.assetsTotal + summary.investmentsTotal;

    return {
      todayISO,
      totalBalance: summary.totalBalance,
      totalBalanceFormatted: formatINR(summary.totalBalance),
      totalOwned,
      totalOwnedFormatted: formatINR(totalOwned),
      liabilitiesTotal: summary.liabilitiesTotal,
      liabilitiesTotalFormatted: formatINR(summary.liabilitiesTotal),
      netWorth: summary.netWorth,
      netWorthFormatted: formatINR(summary.netWorth),
      netWorthWithPapers: paperSummary.netWorthWithPapers,
      netWorthWithPapersFormatted: paperSummary.netWorthWithPapersFormatted,
      papersCount: paperSummary.count,
      moneyIn30d: summary.moneyIn30d,
      moneyIn30dFormatted: formatINR(summary.moneyIn30d),
      moneyOut30d: summary.moneyOut30d,
      moneyOut30dFormatted: formatINR(summary.moneyOut30d),
      netGap30d: summary.gap30d,
      lowestBalance30d: summary.lowestBalance30d,
      lowestBalance30dFormatted: formatINR(summary.lowestBalance30d),
      lowestBalanceDate30d: summary.lowestBalanceDate30d,
      worstAccountLabel: worstAcc
        ? getFriendlyAccountName(worstAcc, members)
        : null,
      worstAccountBalance30d: summary.worstAccountBalance30d,
      worstAccountBalance30dFormatted: formatINR(summary.worstAccountBalance30d),
      worstAccountShortfall:
        summary.worstAccountBalance30d < 0
          ? Math.abs(summary.worstAccountBalance30d)
          : 0,
      worstAccountShortfallFormatted:
        summary.worstAccountBalance30d < 0
          ? formatINR(Math.abs(summary.worstAccountBalance30d))
          : formatINR(0),
      worstAccountDate30d: summary.worstAccountDate30d,
      atRiskCount: summary.atRiskCount,
      dueSoonCount: summary.dueSoonCount,
      missingNomineeCount: accountsWithoutNominee.length,
      accountsWithoutNominee,
      heroDeadlineDate: summary.heroDeadlineDate,
      heroDeadlineWeekday: summary.heroDeadlineDate
        ? formatWeekdayShort(summary.heroDeadlineDate, 'en')
        : null,
      accounts: accountOverviews,
      topRisks,
    };
  }

  function get_member(name: string) {
    const member = findMemberByQuery(name, members);
    if (!member) {
      return {
        found: false,
        message: `No family member matched "${name}".`,
        availableMembers: members.map((m) => `${m.name} (${m.shortLabelEn})`),
      };
    }

    const memberAccounts = accounts
      .filter((a) => a.holderId === member.id)
      .map((acc) => {
        const accSummary = summary.accountSummaries[acc.id];
        return {
          accountLabel: getFriendlyAccountName(acc, members),
          bank: acc.bank,
          balance: acc.balance,
          balanceFormatted: formatINR(acc.balance),
          nomineeMissing: !accountHasNominee(acc),
          lowestBalance30d: accSummary ? accSummary.lowestBalance30d : acc.balance,
          lowestBalance30dFormatted: formatINR(
            accSummary ? accSummary.lowestBalance30d : acc.balance
          ),
          shortfallAmount: accSummary ? accSummary.shortfallAmount : 0,
          shortfallFormatted: formatINR(
            accSummary ? accSummary.shortfallAmount : 0
          ),
        };
      });

    const memberItems = evaluated
      .filter((ev) => memberInvolvesItem(member.id, ev.item, accounts))
      .map((ev) => serializeEvaluatedItem(ev, members, accounts));

    return {
      found: true,
      member: {
        id: member.id,
        name: member.name,
        shortLabelEn: member.shortLabelEn,
        shortLabelHi: member.shortLabelHi,
      },
      accounts: memberAccounts,
      missingNomineeCount: memberAccounts.filter((a) => a.nomineeMissing).length,
      items: memberItems,
    };
  }

  function get_account(nameOrBank: string) {
    const account = findAccountByQuery(nameOrBank, accounts, members);
    if (!account) {
      return {
        found: false,
        message: `No bank account matched "${nameOrBank}".`,
        availableAccounts: accounts.map((a) => getFriendlyAccountName(a, members)),
      };
    }

    const holder = members.find((m) => m.id === account.holderId);
    const accSummary = summary.accountSummaries[account.id];
    const linkedItems = evaluated
      .filter((ev) => ev.item.accountId === account.id)
      .map((ev) => serializeEvaluatedItem(ev, members, accounts));

    return {
      found: true,
      accountLabel: getFriendlyAccountName(account, members),
      holderName: holder ? `${holder.name} (${holder.shortLabelEn})` : account.holderId,
      bank: account.bank,
      balance: account.balance,
      balanceFormatted: formatINR(account.balance),
      nomineeMissing: !accountHasNominee(account),
      lowestBalance30d: accSummary ? accSummary.lowestBalance30d : account.balance,
      lowestBalance30dFormatted: formatINR(
        accSummary ? accSummary.lowestBalance30d : account.balance
      ),
      lowestBalanceDate30d: accSummary ? accSummary.lowestBalanceDate30d : todayISO,
      shortfallAmount: accSummary ? accSummary.shortfallAmount : 0,
      shortfallFormatted: formatINR(
        accSummary ? accSummary.shortfallAmount : 0
      ),
      items: linkedItems,
    };
  }

  function list_items(
    filter: 'at_risk' | 'dues' | 'income' | 'member',
    memberName?: string
  ) {
    let filtered: EvaluatedMoneyItem[] = [];

    if (filter === 'at_risk') {
      filtered = evaluated.filter((ev) => ev.status === 'at_risk');
    } else if (filter === 'dues') {
      filtered = evaluated.filter(
        (ev) =>
          (ev.item.category === 'Due' || ev.item.category === 'Insurance') &&
          !ev.item.isPaid
      );
    } else if (filter === 'income') {
      filtered = evaluated.filter((ev) => ev.item.category === 'Income');
    } else if (filter === 'member') {
      const m = memberName ? findMemberByQuery(memberName, members) : null;
      filtered = m
        ? evaluated.filter((ev) => memberInvolvesItem(m.id, ev.item, accounts))
        : evaluated;
    } else {
      filtered = evaluated;
    }

    const serialized = filtered.map((ev) =>
      serializeEvaluatedItem(ev, members, accounts)
    );
    const totalAmount = serialized.reduce((sum, it) => sum + it.amount, 0);

    return {
      filter,
      count: serialized.length,
      totalAmount,
      totalAmountFormatted: formatINR(totalAmount),
      items: serialized,
    };
  }

  function simulate_transfer(
    fromAccountQuery: string,
    toAccountQuery: string,
    amount: number,
    date?: string
  ) {
    const fromAcc = findAccountByQuery(fromAccountQuery, accounts, members);
    const toAcc = findAccountByQuery(toAccountQuery, accounts, members);

    if (!fromAcc || !toAcc) {
      return {
        ok: false,
        message: 'Could not identify both source and destination accounts.',
        availableAccounts: accounts.map((a) => getFriendlyAccountName(a, members)),
      };
    }

    if (fromAcc.id === toAcc.id) {
      return {
        ok: false,
        message: 'Source and destination accounts must be different.',
      };
    }

    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    const transferDate =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : todayISO;

    const beforeFrom = summary.accountSummaries[fromAcc.id];
    const beforeTo = summary.accountSummaries[toAcc.id];

    // Apply transfer either directly to balances (if today/past) or as paired dated cashflow entries
    let simAccounts = accounts.map((a) => ({ ...a }));
    let simItems: MoneyItem[] = items.map((it) => ({ ...it }));

    if (transferDate <= todayISO) {
      simAccounts = simAccounts.map((a) => {
        if (a.id === fromAcc.id) return { ...a, balance: a.balance - cleanAmount };
        if (a.id === toAcc.id) return { ...a, balance: a.balance + cleanAmount };
        return a;
      });
    } else {
      simItems = [
        ...simItems,
        {
          id: 'sim-transfer-out',
          category: 'Due',
          name: 'Simulated Transfer Out',
          provider: fromAcc.bank,
          amount: cleanAmount,
          date: transferDate,
          frequency: 'once',
          owner: 'Self',
          ownerMemberId: fromAcc.holderId,
          accountId: fromAcc.id,
          confidence: 1,
          sourceQuotes: { amount: formatINR(cleanAmount), date: transferDate },
          explanationEn: 'Simulated transfer debit.',
          explanationHi: 'सिम्युलेटेड ट्रांसफर डेबिट।',
          autoDebit: true,
          isPaid: false,
        },
        {
          id: 'sim-transfer-in',
          category: 'Income',
          name: 'Simulated Transfer In',
          provider: toAcc.bank,
          amount: cleanAmount,
          date: transferDate,
          frequency: 'once',
          owner: 'Self',
          ownerMemberId: toAcc.holderId,
          accountId: toAcc.id,
          confidence: 1,
          sourceQuotes: { amount: formatINR(cleanAmount), date: transferDate },
          explanationEn: 'Simulated transfer credit.',
          explanationHi: 'सिम्युलेटेड ट्रांसफर क्रेडिट।',
          incomeStatus: 'expected',
        },
      ];
    }

    const afterEval = evaluateHouseholdMoney(
      simItems,
      members,
      simAccounts,
      evalLanguage,
      todayISO
    );

    const afterFrom = afterEval.summary.accountSummaries[fromAcc.id];
    const afterTo = afterEval.summary.accountSummaries[toAcc.id];
    const remainingToShortfall = afterTo ? afterTo.shortfallAmount : 0;
    const donorStaysSafe = (afterFrom ? afterFrom.lowestBalance30d : 0) >= 0;

    return {
      ok: true,
      fromAccount: getFriendlyAccountName(fromAcc, members),
      toAccount: getFriendlyAccountName(toAcc, members),
      transferAmount: cleanAmount,
      transferAmountFormatted: formatINR(cleanAmount),
      transferDate,
      before: {
        fromBalance: fromAcc.balance,
        fromBalanceFormatted: formatINR(fromAcc.balance),
        toBalance: toAcc.balance,
        toBalanceFormatted: formatINR(toAcc.balance),
        toShortfall: beforeTo ? beforeTo.shortfallAmount : 0,
        toShortfallFormatted: formatINR(beforeTo ? beforeTo.shortfallAmount : 0),
        householdAtRiskCount: summary.atRiskCount,
      },
      after: {
        fromBalance: fromAcc.balance - cleanAmount,
        fromBalanceFormatted: formatINR(fromAcc.balance - cleanAmount),
        fromLowest30d: afterFrom ? afterFrom.lowestBalance30d : 0,
        fromLowest30dFormatted: formatINR(
          afterFrom ? afterFrom.lowestBalance30d : 0
        ),
        toBalance: toAcc.balance + cleanAmount,
        toBalanceFormatted: formatINR(toAcc.balance + cleanAmount),
        toLowest30d: afterTo ? afterTo.lowestBalance30d : 0,
        toLowest30dFormatted: formatINR(afterTo ? afterTo.lowestBalance30d : 0),
        toRemainingShortfall: remainingToShortfall,
        toRemainingShortfallFormatted: formatINR(remainingToShortfall),
        donorStaysSafe,
        coversDestinationShortfall: remainingToShortfall === 0,
        householdAtRiskCount: afterEval.summary.atRiskCount,
      },
    };
  }

  function executeTool(name: string, args: Record<string, unknown> = {}) {
    switch (name) {
      case 'get_overview':
        return get_overview();
      case 'get_member':
        return get_member(String(args.name ?? ''));
      case 'get_account':
        return get_account(String(args.name_or_bank ?? args.account ?? ''));
      case 'list_items': {
        const rawFilter = String(args.filter ?? 'at_risk').toLowerCase();
        const validFilter =
          rawFilter === 'at_risk' ||
          rawFilter === 'dues' ||
          rawFilter === 'income' ||
          rawFilter === 'member'
            ? rawFilter
            : 'at_risk';
        return list_items(
          validFilter,
          typeof args.member_name === 'string' ? args.member_name : undefined
        );
      }
      case 'list_papers':
        return list_papers();
      case 'simulate_transfer':
        return simulate_transfer(
          String(args.from_account ?? ''),
          String(args.to_account ?? ''),
          Number(args.amount ?? 0),
          typeof args.date === 'string' ? args.date : undefined
        );
      default:
        return { error: `Unknown tool: ${name}` };
    }
  }

  return {
    get_overview,
    get_member,
    get_account,
    list_items,
    list_papers,
    simulate_transfer,
    executeTool,
    getAccountLabel: (acc: FamilyAccount) =>
      getAccountLabel(acc, members, evalLanguage),
  };
}

/**
 * Extracts all Rupee numbers mentioned in a response (e.g. ₹18,240, ₹ 9,000, Rs. 3,499, ₹1.12 lakh)
 * and verifies each appears in the collected tool payloads.
 */
function collectNumbersDeep(value: unknown, bucket: Set<number>): void {
  if (typeof value === 'number' && Number.isFinite(value)) {
    bucket.add(Math.abs(Math.round(value)));
    bucket.add(Math.abs(value));
    return;
  }
  if (typeof value === 'string') {
    const matches = value.matchAll(/-?\d[\d,]*(?:\.\d+)?/g);
    for (const m of matches) {
      const parsed = Number(m[0].replace(/,/g, ''));
      if (Number.isFinite(parsed)) {
        bucket.add(Math.abs(Math.round(parsed)));
        bucket.add(Math.abs(parsed));
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectNumbersDeep(entry, bucket);
    return;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectNumbersDeep(v, bucket);
  }
}

export function extractRupeeAmounts(text: string): number[] {
  const results: number[] = [];
  // Matches ₹18,240 | ₹ 9,000 | Rs. 3,499 | Rs 42350 | INR 6,800 (with optional lakh/crore/k suffix)
  const pattern =
    /(?:₹|Rs\.?|INR)\s*-?(\d[\d,]*(?:\.\d+)?)(?:\s*(lakh|lakhs|lac|crore|crores|k)\b)?/gi;

  for (const match of text.matchAll(pattern)) {
    const rawNum = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(rawNum)) continue;
    const unit = (match[2] ?? '').toLowerCase();
    let scaled = rawNum;
    if (unit === 'lakh' || unit === 'lakhs' || unit === 'lac') {
      scaled = rawNum * 100000;
    } else if (unit === 'crore' || unit === 'crores') {
      scaled = rawNum * 10000000;
    } else if (unit === 'k') {
      scaled = rawNum * 1000;
    }
    results.push(Math.abs(Math.round(scaled)));
  }

  return results;
}

export function verifyRupeeNumbersInText(
  answer: string,
  toolPayloads: unknown[]
): { valid: boolean; mentioned: number[]; missing: number[] } {
  const mentioned = extractRupeeAmounts(answer);
  if (mentioned.length === 0) {
    return { valid: true, mentioned: [], missing: [] };
  }

  const allowedNumbers = new Set<number>();
  collectNumbersDeep(toolPayloads, allowedNumbers);

  // Also allow simple pairwise sums/differences of allowed numbers? NO — prompt specifically says:
  // "Code checks that every ₹ amount in the answer appears in tool results; if not, retry once, then show 'Let me check that again'."
  // So we check exact appearance (within ₹1 rounding tolerance) in tool results!
  const missing: number[] = [];
  for (const amt of mentioned) {
    let found = false;
    for (const candidate of allowedNumbers) {
      if (Math.abs(candidate - amt) <= 1) {
        found = true;
        break;
      }
    }
    if (!found) {
      missing.push(amt);
    }
  }

  return {
    valid: missing.length === 0,
    mentioned,
    missing,
  };
}
