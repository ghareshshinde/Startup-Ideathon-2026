// src/config/strings.ts
function formatINR(amount, showSign = false) {
  const safeVal = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safeVal).toLocaleString("en-IN");
  if (safeVal < 0) return `\u2212\u20B9${absFormatted}`;
  if (showSign && safeVal > 0) return `+\u20B9${absFormatted}`;
  return `\u20B9${absFormatted}`;
}
function formatShortDate(isoDate, lang) {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC"
  });
}
function formatWeekdayShort(isoDate, lang) {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    weekday: "short",
    timeZone: "UTC"
  });
}
function getAccountLabel(account, members, lang) {
  const holder = members.find((m) => m.id === account.holderId);
  const holderShort = holder ? lang === "hi" ? holder.shortLabelHi : holder.shortLabelEn : account.bank;
  return STRINGS[lang].accountDisplayName(holderShort, account.bank);
}
function shortenProvider(provider, maxWords = 2) {
  const cleaned = provider.trim().replace(/\s+/g, " ");
  if (!cleaned) return "Bank";
  const words = cleaned.split(" ");
  return words.slice(0, maxWords).join(" ");
}
function clampWords(line, maxWords = 8) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return words.slice(0, maxWords).join(" ");
}
var STRINGS = {
  en: {
    logoAria: "saarthi",
    logoHomeAria: "Go to Saarthi landing page",
    householdName: "Sharma family",
    membersCountLabel: (count) => `${count}`,
    householdButtonAria: "Open Sharma family switcher",
    switcherAllFamily: "All Sharma family",
    switcherManageFamily: "Manage family & map",
    switcherMembersHeading: "Filter Home by member",
    currencySymbol: "\u20B9",
    percentSymbol: "%",
    metaSeparator: "\xB7",
    bulletSeparator: "\xB7",
    maskedPrefix: "\u2022\u2022",
    quoteOpen: "\u201C",
    quoteClose: "\u201D",
    langEn: "EN",
    langHi: "\u0939\u093F\u0902\u0926\u0940",
    langToggleAria: "Switch language between English and Hindi",
    tabs: {
      home: "Home",
      family: "Family",
      inbox: "Inbox",
      ask: "Ask"
    },
    landing: {
      heroHeadline: "No missed dues. No money lost.",
      heroSubline: "Saarthi reads your family's bills, loans and income, and tells you which account will fall short, days before it does.",
      openSaarthiCta: "Get started",
      howItWorksCta: "How it works",
      previewLabel: "Live household verdict",
      previewOpenHint: "Open full view",
      storiesAria: "Why families miss payments",
      storyOneTitle: "An insurance premium was missed. The cheque came back.",
      storyOneBody: "Money was in the other account.",
      storyTwoTitle: "Your Google Cloud bill: card declined, site went down.",
      storyTwoBody: "Money was in the other account.",
      howItWorksHeading: "How it works",
      steps: [
        {
          title: "Read",
          body: "Gemini reads bills, statements and messages"
        },
        {
          title: "Forecast",
          body: "Code checks every family account day by day"
        },
        {
          title: "Prepare",
          body: "One action and a message ready to send; you decide"
        }
      ],
      trustItems: [
        "Account numbers masked before AI",
        "Numbers decided by code, not AI",
        "Saarthi never moves money"
      ],
      footerAttribution: "Built with Gemini on Google AI Studio",
      eyebrow: "AI money brain for Indian families",
      seeHowLink: "See how it works",
      mapCaption: "Every kind of family money, one brain",
      storiesTitle: "It happens when money sits in the wrong account.",
      costTitle: "A year of missed payments costs 12x Saarthi.",
      costRows: [
        { label: "Cheque or auto-debit return", detail: "Bank charge + GST", amount: "\u20B9590" },
        { label: "Missed home loan EMI", detail: "Bank + lender charge + penal interest", amount: "\u20B91,458" },
        { label: "Credit card bill paid late", detail: "Late fee + 3.75% a month interest + GST", amount: "\u20B93,968" }
      ],
      costTotal: "\u20B912,032",
      costTotalLabel: "lost in a year if this happens twice",
      costSaarthiPrice: "\u20B9999",
      costSaarthiLabel: "Saarthi, for the whole family, a year",
      costFootnote: "Typical bank and lender charges incl. 18% GST; they vary by bank.",
      stackTitle: "Built on Google AI",
      stackItems: [
        { name: "Gemini", role: "Reads bills, mail and statements" },
        { name: "Agent Development Kit", role: "Answers from your own numbers" },
        { name: "Google Search grounding", role: "Checks bank and RBI rules" },
        { name: "Gemini Live API", role: "Talk in Hindi or English" },
        { name: "Gmail API", role: "Read-only money mail" },
        { name: "Google AI Studio", role: "Where Saarthi was built" }
      ],
      trustTitle: "Built so a family can trust it.",
      trustBodies: [
        "PAN, Aadhaar, card and account numbers are hidden before any AI reads a word.",
        "Every rupee you see is calculated by code. AI only explains it.",
        "Saarthi prepares the move and the message. You decide and act."
      ],
      closeTitle: "See your family's next 30 days."
    },
    relations: {
      you: "You",
      spouse: "Spouse",
      papa: "Father",
      mummy: "Mother",
      son_student: "Son, student"
    },
    heroNeedsYouBefore: (count, weekday) => count === 1 ? `1 thing needs you before ${weekday}` : `${count} things need you before ${weekday}`,
    heroNeedsYouToday: (count) => count === 1 ? "1 thing needs you today" : `${count} things need you today`,
    heroAllCovered: "All covered for 30 days",
    homeEmptyTitle: "Add your first bill or statement to see your next 30 days",
    tightestAccountLine: (accountLabel, last4, formattedAmount, formattedDate) => `${accountLabel} \u2022\u2022${last4}: ${formattedAmount} on ${formattedDate}`,
    heroLowestAccount: (accountLabel, formattedAmount, formattedDate) => `Lowest balance ${formattedAmount} in ${accountLabel} on ${formattedDate}`,
    heroLowestHousehold: (formattedAmount, formattedDate) => `Lowest balance ${formattedAmount} on ${formattedDate}`,
    filteringByMember: (memberName, relation) => `Showing ${memberName} (${relation})`,
    showAllFamily: "Show all family",
    doThisFirstTitle: "Do this first",
    next30DaysTitle: "Next 30 days",
    moneyInLabel: "Coming in (30 days)",
    moneyOutLabel: "Going out (30 days)",
    lowestPointLabel: "Tightest account",
    allAccountsBalance: (formattedAmount) => `4 accounts \xB7 ${formattedAmount}`,
    editBalancesLink: "Edit balances",
    netWorthShort: "Net worth",
    addDocumentButton: "Add document",
    addDocumentCollapse: "Close",
    closeSheetAria: "Close add document sheet",
    readerSubtitle: "Paste any SMS, email, statement, or notice in English or Hindi.",
    pastePlaceholder: "Paste any bank SMS, EMI alert, salary email, insurance notice, or statement...",
    pasteAria: "Paste household financial text to read",
    inboxTitle: "Inbox",
    unreadMessagesHeading: "Unread money messages",
    unreadCountTag: (count) => `${count} unread`,
    noUnreadTitle: "All messages read",
    noUnreadBody: "Use Add document anytime to paste a new SMS, email, or notice.",
    readHistoryHeading: "Read",
    readHistoryItems: (count) => `${count} ${count === 1 ? "item" : "items"} extracted`,
    readHistoryEmpty: "Messages you read will appear here with their privacy receipts.",
    readButton: "Read",
    readingButton: "Reading...",
    clearInputButton: "Clear",
    clearAllButton: "Clear all",
    emptyInputError: "Paste a message before tapping Read.",
    readGenericError: "Could not read this document right now. Please retry.",
    retryButton: "Retry",
    connectGmailButton: "Connect Gmail",
    readMyGmailButton: "Read my Gmail",
    resumeGmailButton: "Resume",
    connectingGmailButton: "Connecting...",
    disconnectGmailLink: "Disconnect Gmail",
    refreshGmailButton: "Read my Gmail",
    gmailSectionTitle: "Gmail",
    gmailSectionSubtitle: "Read-only scan of the last 6 months (up to 50 emails). Filtered locally before reading; email bodies are never stored.",
    gmailConnectedAs: (email) => `Connected \xB7 ${email}`,
    gmailSearchingLabel: "Checking last 6 months of Gmail...",
    gmailProgressReading: (total, moneyEmails, itemsFound, skipped) => `Read ${total} emails: ${moneyEmails} money emails, ${itemsFound} items found, ${skipped} skipped`,
    gmailProgressDone: (total, moneyEmails, itemsFound, skipped) => `Read ${total} emails: ${moneyEmails} money emails, ${itemsFound} items found, ${skipped} skipped`,
    gmailProgressNone: "No money emails found in the last 6 months.",
    gmailPausedQuota: (seconds) => seconds > 0 ? `Paused, Gemini limit reached. Resume in ${seconds}s` : "Paused, Gemini limit reached. Tap Resume to continue",
    gmailPausedVoice: "Paused while voice is open",
    gmailReadyToReadHint: "Connected. Tap Read my Gmail when ready.",
    gmailSkippedNotMoney: (count) => `${count} skipped, not money mail`,
    gmailApiChip: "Gmail API",
    fromGmailTag: (sender, formattedDate) => `From Gmail \xB7 ${sender} \xB7 ${formattedDate}`,
    whoIsThisFor: "Who is this for?",
    gmailErrorGeneric: "Could not connect to Gmail right now. Please try again.",
    gmailErrorPopupClosed: "Google sign-in was closed before completing.",
    privacyNoPii: "Checked locally \xB7 No sensitive IDs found",
    privacyMaskedSummary: (count) => `Masked ${count} sensitive ${count === 1 ? "field" : "fields"} locally before reading`,
    privacyMaskedCompact: (count) => count > 0 ? `${count} masked` : "No IDs found",
    privacyShowMasked: "Inspect masked text",
    privacyHideMasked: "Hide masked text",
    privacySentHeader: "Exact text sent to Gemini",
    privacyFields: {
      pan: "PAN",
      card: "Card",
      aadhaar: "Aadhaar",
      phone: "Phone",
      email: "Email",
      longNumber: "9+ digit ID"
    },
    familyTitle: "Sharma family",
    familyMapTitle: "Household money map",
    familyMapAria: "Interactive family money network connecting members, accounts, and cashflow items",
    familyMapHint: "Hover or tap any neuron to trace its cashflow path \xB7 scrub below to replay 30 days",
    familyMapPinHint: "Drag gently to inspect \xB7 zoom in for item labels",
    familyMapEmpty: "No active household money flows to map yet.",
    familyMapFitButton: "Fit to view",
    familyMapClearFocus: "Clear",
    familyMapFilterAll: "All",
    familyMapFilterAtRisk: "At risk only",
    showOnMapButton: "Show on map",
    openFamilyMapLink: "Open family map",
    prepareMessageAction: "Prepare message",
    seeItOnMapAction: "See it on the map",
    copyMessageButton: "Copy",
    copiedMessageLabel: "Copied",
    whyAtRiskLabel: "Why it is at risk",
    suggestedMoveLabel: "Suggested move",
    buildPreparedMessage: (title, amountStr, actionLine) => `Quick reminder for ${title} (${amountStr}): ${actionLine}.`,
    familyMapMore: (count) => `+${count} more`,
    familyMapLegend: {
      income: "Income",
      due: "Due",
      atRisk: "At risk",
      dueSoon: "Due in 7d",
      suggestedMove: "Rescue signal",
      person: "Person",
      account: "Account (ring = 30-day cover)",
      item: "Money item"
    },
    familyMapRescueLabel: (formattedAmount, shortDayLabel, isToday) => isToday ? `Move ${formattedAmount} today` : `Move ${formattedAmount} by ${shortDayLabel}`,
    familyMapRescueCaption: (fromAccountLabel, toAccountLabel, formattedAmount, shortDayLabel, isToday) => isToday ? `Rescue signal: ${formattedAmount} from ${fromAccountLabel} to ${toAccountLabel} today` : `Rescue signal: ${formattedAmount} from ${fromAccountLabel} to ${toAccountLabel} by ${shortDayLabel}`,
    familyMapTooltip: {
      paidFrom: "Paid from",
      creditedTo: "Credited to",
      dueDate: "Due date",
      balance: "Balance",
      lowest30d: "30-day low",
      status: "Status",
      unassigned: "Unassigned",
      rescued: "Settled by rescue",
      short30d: "Short in 30 days",
      covered30d: "Covered for 30 days",
      covers30dPct: (pct) => `Covers ${pct}% of 30d dues`,
      itemsCount: (n) => `${n} ${n === 1 ? "item" : "items"}`,
      accountsCount: (n) => `${n} ${n === 1 ? "account" : "accounts"}`
    },
    familyMapScrubber: {
      ariaLabel: "30-day forecast timeline scrubber",
      playAria: "Play 30-day forecast",
      pauseAria: "Pause 30-day forecast",
      todayLabel: "Today",
      plus30Label: "+30 days",
      dayOffsetTag: (days, formattedDate) => days === 0 ? `Today \xB7 ${formattedDate}` : `+${days}d \xB7 ${formattedDate}`,
      rescueDayTag: (fromLabel, toLabel, formattedAmount) => `Rescue: ${formattedAmount} ${fromLabel} \u2192 ${toLabel}`,
      shortDayTag: (accountLabel, formattedAmount) => `${accountLabel} short ${formattedAmount}`,
      calmDayTag: (formattedDate) => `Forecast \xB7 ${formattedDate}`
    },
    familyMapAccountShortCaption: (accountLabel, shortAmount, weekday) => `${accountLabel}: short ${shortAmount} on ${weekday}`,
    familyMapAccountOkCaption: (accountLabel, lowestAmount) => `${accountLabel}: covered \xB7 lowest ${lowestAmount}`,
    familyMapMemberCaption: (memberName, itemCount, totalAmount) => `${memberName}: ${itemCount} ${itemCount === 1 ? "item" : "items"} \xB7 ${totalAmount}`,
    familyMapItemCaption: (title, amount, dateStr, statusLabel) => `${title}: ${amount} on ${dateStr} \xB7 ${statusLabel}`,
    memberAccountsHeading: "Accounts",
    memberNoAccounts: "No linked bank account",
    memberItemsHeading: "Owns or pays",
    memberNoItems: "No upcoming items",
    viewMemberOnHome: (name) => `Filter Home to ${name}`,
    editAccountBalanceAria: (accountLabel) => `Edit balance for ${accountLabel}`,
    whichAccountPays: "Which account pays?",
    whichAccountReceives: "Which account receives?",
    cardFromAccount: (itemLabel, accountLabel) => `${itemLabel} \xB7 from ${accountLabel}`,
    cardToAccount: (itemLabel, accountLabel) => `${itemLabel} \xB7 to ${accountLabel}`,
    possessiveTitle: (ownerShort, itemShort) => `${ownerShort}'s ${itemShort}`,
    accountDisplayName: (holderShort, bank) => `${holderShort}'s ${bank}`,
    filters: {
      all: "All",
      at_risk: "At risk",
      dues: "Dues",
      income: "Income",
      investments: "Investments",
      assets_loans: "Assets & Loans",
      insurance: "Insurance"
    },
    itemsHeading: "All items",
    itemsCount: (count) => `${count} ${count === 1 ? "item" : "items"}`,
    emptyFilterTitle: "No items in this view",
    emptyFilterBody: "Switch filters or add a money message to update your picture.",
    emptyAllTitle: "No money items yet",
    emptyAllBody: "Tap Add document to read an SMS, email, statement, or notice.",
    markPaid: "Mark paid",
    markUnpaid: "Undo paid",
    deleteItem: "Delete",
    showDetails: "Source & details",
    hideDetails: "Hide details",
    sourceQuotesTitle: "Exact source quotes",
    amountQuoteLabel: "Amount quote",
    dateQuoteLabel: "Date quote",
    confidenceLabel: "Extraction confidence",
    autoDebitYes: "Auto-debit on",
    autoDebitNo: "Manual payment",
    bouncedLabel: "Missed",
    currentValueLabel: "Current value",
    outstandingLabel: "Outstanding",
    interestRateLabel: "Interest rate",
    emiLabel: "Monthly EMI",
    coverLabel: "Cover",
    premiumLabel: "Premium",
    expiryLabel: "Policy expiry",
    incomeStatusLabel: "Credit status",
    categories: {
      Income: "Income",
      Due: "Due",
      Investment: "Investment",
      Asset: "Asset",
      Liability: "Liability",
      Insurance: "Insurance"
    },
    frequencies: {
      once: "Once",
      monthly: "Monthly",
      quarterly: "Quarterly",
      yearly: "Yearly"
    },
    owners: {
      Self: "Self",
      Father: "Father",
      Mother: "Mother",
      Child: "Child",
      Spouse: "Spouse"
    },
    incomeStatuses: {
      credited: "Credited",
      expected: "Expected"
    },
    statuses: {
      at_risk: "At risk",
      due_soon: "Due soon",
      on_track: "On track",
      paid: "Paid"
    },
    askTitle: "Ask Saarthi",
    askSubtitle: "Every rupee figure is checked against live Sharma family accounts.",
    askPlaceholder: "Ask about any due, balance, transfer, or bank rule\u2026",
    askSendAria: "Send question to Saarthi",
    askThinking: "Checking family numbers\u2026",
    askSuggestions: [
      "Can Rajesh pay his LIC premium this week?",
      "What needs me before Monday?",
      "\u0915\u094D\u092F\u093E \u0907\u0938 \u092E\u0939\u0940\u0928\u0947 \u092A\u0948\u0938\u0947 \u0915\u092E \u092A\u0921\u093C\u0947\u0902\u0917\u0947?"
    ],
    askTraceAgent: (agentName) => `Agent: ${agentName}`,
    askTraceTools: (tools) => `Tools: ${tools.join(", ")}`,
    askGoogleSearchChip: "Google Search",
    askSourcesLabel: "Source",
    askVoiceOriginTag: "Voice",
    askUnverifiedFallback: "Let me check that again",
    askErrorGeneric: "Could not reach Saarthi right now. Please try again.",
    askEmptyHint: "Tap a question below or type in English or Hindi.",
    askClearChat: "Clear chat",
    voiceFabAria: "Tap to talk to Saarthi",
    voiceTapOrbAria: "Tap to talk",
    voiceChipLabel: "Gemini Live",
    voiceFallbackChipLabel: "Voice (fallback)",
    voiceTransportLabels: {
      ephemeral: "Direct token",
      ws_bridge: "Live",
      browser_fallback: "Browser speech"
    },
    playBriefingButton: "Play my briefing",
    voiceStates: {
      idle: "Tap to talk",
      connecting: "Connecting to Gemini Live",
      listening: "Listening",
      thinking: "Thinking",
      speaking: "Speaking",
      muted: "Muted",
      unavailable: "Voice is unavailable right now"
    },
    voiceControls: {
      mute: "Mute",
      unmute: "Unmute",
      close: "Minimise",
      resume: "Open voice",
      stop: "End voice"
    },
    voiceMicErrors: {
      denied: "Allow the mic for this site in the address bar, then tap again",
      frame_blocked: "Open Saarthi in a new tab to talk",
      not_found: "No microphone found",
      in_use: "Another app is using the mic"
    },
    voiceOpenNewTabButton: "Open in new tab",
    voiceMicDeniedBody: "You can keep using text Ask anytime.",
    voiceMicDeniedAction: "Switch to Ask",
    voiceListeningHint: "Speak in English or Hindi",
    voiceBriefingHint: "Reading your top 3 family risks",
    voiceMinimizedLabel: "Saarthi Voice",
    voiceErrorGeneric: "Voice is unavailable right now",
    voiceLangShortEn: "EN",
    voiceLangShortHi: "\u0939\u093F",
    voiceSpeakerYou: "You",
    voiceSpeakerSaarthi: "Saarthi",
    voicePrivacyChip: "Only your family's data",
    voiceConnectTimeout: "Could not connect. Try again",
    voiceQuotaLimitError: "Gemini voice limit reached, try again in a minute",
    voiceTryAgainButton: "Try again",
    voiceInterruptedTag: "(interrupted)",
    today: "Today",
    tomorrow: "Tomorrow",
    yesterday: "Yesterday",
    inDays: (n) => `In ${n} ${n === 1 ? "day" : "days"}`,
    daysAgo: (n) => `${n} ${n === 1 ? "day" : "days"} ago`,
    initialEntries: {
      hdfcShort: "home loan",
      hdfcName: "HDFC Home Loan EMI",
      hdfcExpEn: "Auto-debit home loan EMI scheduled in 3 days.",
      hdfcExpHi: "\u0939\u094B\u092E \u0932\u094B\u0928 \u0908\u090F\u092E\u0906\u0908 3 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0911\u091F\u094B-\u0921\u0947\u092C\u093F\u091F \u0939\u094B\u0917\u0940\u0964",
      salaryShort: "salary",
      salaryName: "Monthly Salary Credit",
      salaryExpEn: "Expected monthly salary credit arriving in 6 days.",
      salaryExpHi: "\u092E\u093E\u0938\u093F\u0915 \u0935\u0947\u0924\u0928 6 \u0926\u093F\u0928\u094B\u0902 \u092E\u0947\u0902 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u0906\u090F\u0917\u093E\u0964",
      bajajShort: "Bajaj EMI",
      bajajName: "Bajaj Finserv EMI",
      bajajExpEn: "EMI was missed because the balance was too low.",
      bajajExpHi: "\u0915\u092E \u092C\u0948\u0932\u0947\u0902\u0938 \u0915\u0947 \u0915\u093E\u0930\u0923 \u0908\u090F\u092E\u0906\u0908 \u091B\u0942\u091F \u0917\u0908\u0964",
      rohanLoanShort: "student loan",
      rohanLoanName: "SBI Education Loan EMI",
      rohanLoanExpEn: "Rohan education loan EMI debits Rajesh SBI in 4 days.",
      rohanLoanExpHi: "\u0930\u094B\u0939\u0928 \u0915\u093E \u0936\u093F\u0915\u094D\u0937\u093E \u0932\u094B\u0928 EMI 4 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0930\u093E\u091C\u0947\u0936 \u0915\u0947 SBI \u0938\u0947 \u0915\u091F\u0947\u0917\u093E\u0964",
      papaLicShort: "LIC premium",
      papaLicName: "LIC Jeevan Anand Premium",
      papaLicExpEn: "LIC renewal premium is within its 30-day grace window.",
      papaLicExpHi: "LIC \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E 30 \u0926\u093F\u0928 \u0915\u0940 \u0917\u094D\u0930\u0947\u0938 \u0905\u0935\u0927\u093F \u0915\u0947 \u092D\u0940\u0924\u0930 \u092C\u0915\u093E\u092F\u093E \u0939\u0948\u0964",
      papaPensionShort: "pension",
      papaPensionName: "Monthly Pension Credit",
      papaPensionExpEn: "Monthly pension credits Rajesh SBI account on the 1st.",
      papaPensionExpHi: "\u0930\u093E\u091C\u0947\u0936 \u0915\u0940 \u092E\u093E\u0938\u093F\u0915 \u092A\u0947\u0902\u0936\u0928 1 \u0924\u093E\u0930\u0940\u0916 \u0915\u094B SBI \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u0906\u090F\u0917\u0940\u0964",
      papaSipShort: "SIP",
      papaSipName: "SBI Mutual Fund SIP",
      papaSipExpEn: "Monthly \u20B95,000 SIP invested from Rajesh SBI account.",
      papaSipExpHi: "\u0930\u093E\u091C\u0947\u0936 \u0915\u0947 SBI \u0916\u093E\u0924\u0947 \u0938\u0947 \u0939\u0930 \u092E\u0939\u0940\u0928\u0947 \u20B95,000 \u0915\u0940 SIP \u0928\u093F\u0935\u0947\u0936 \u0939\u094B\u0924\u0940 \u0939\u0948\u0964",
      priyaPpfShort: "Sukanya Samriddhi PPF",
      priyaPpfName: "Sukanya Samriddhi PPF",
      priyaPpfExpEn: "Yearly \u20B912,500 Sukanya Samriddhi PPF from Priya Axis account.",
      priyaPpfExpHi: "\u092A\u094D\u0930\u093F\u092F\u093E \u0915\u0947 Axis \u0916\u093E\u0924\u0947 \u0938\u0947 \u0935\u093E\u0930\u094D\u0937\u093F\u0915 \u20B912,500 \u0938\u0941\u0915\u0928\u094D\u092F\u093E \u0938\u092E\u0943\u0926\u094D\u0927\u093F PPF\u0964",
      mummyFdShort: "ICICI FD",
      mummyFdName: "ICICI Fixed Deposit",
      mummyFdExpEn: "Fixed deposit of \u20B92,00,000 at ICICI maturing in March.",
      mummyFdExpHi: "ICICI \u092C\u0948\u0902\u0915 \u092E\u0947\u0902 \u20B92,00,000 \u0915\u0940 FD \u092E\u093E\u0930\u094D\u091A \u092E\u0947\u0902 \u092E\u0948\u091A\u094D\u092F\u094B\u0930 \u0939\u094B\u0917\u0940\u0964"
    },
    formatRiskDetail: (detail) => {
      switch (detail.type) {
        case "bounced":
          return "Missed";
        case "shortfall":
          return detail.days !== null ? `Short ${formatINR(detail.shortAmount)} for ${detail.days} ${detail.days === 1 ? "day" : "days"}` : `Short ${formatINR(detail.shortAmount)}`;
        case "manual_urgent":
          return detail.daysUntil <= 0 ? "Manual due today" : `Manual pay in ${detail.daysUntil} ${detail.daysUntil === 1 ? "day" : "days"}`;
        case "due_soon":
          return `Due in ${detail.daysUntil} ${detail.daysUntil === 1 ? "day" : "days"}`;
        case "grace":
          return `Grace ends in ${detail.daysRemaining} ${detail.daysRemaining === 1 ? "day" : "days"}`;
        case "expiring_soon":
          return `Expires in ${detail.daysUntil} ${detail.daysUntil === 1 ? "day" : "days"}`;
        case "lapsed":
          return "Grace period ended";
      }
    },
    formatActionLine: (item, status, riskDetail, transfer, fromAccountLabel, toAccountLabel, shortDayLabel, shortDateLabel, isTodayDeadline) => {
      const prov = shortenProvider(item.provider, 2);
      const amt = formatINR(item.amount);
      if (status === "paid") {
        return clampWords(`Marked paid, save ${prov} receipt`);
      }
      if (transfer && fromAccountLabel && toAccountLabel) {
        const timing = isTodayDeadline ? "today" : `by ${shortDayLabel}`;
        return `Move ${formatINR(transfer.amount)} from ${fromAccountLabel} to ${toAccountLabel} ${timing}`;
      }
      if (item.category === "Due") {
        if (riskDetail?.type === "bounced") {
          return clampWords(`Pay ${amt} to ${prov} today`);
        }
        if (riskDetail?.type === "shortfall") {
          const target = toAccountLabel ?? prov;
          return clampWords(
            `Move ${formatINR(riskDetail.shortAmount)} to ${target} by ${shortDayLabel}`
          );
        }
        if (riskDetail?.type === "manual_urgent") {
          return clampWords(`Pay ${amt} to ${prov} by ${shortDayLabel}`);
        }
        if (status === "due_soon") {
          return clampWords(`Keep ${amt} ready for ${prov}`);
        }
        return clampWords(`Track ${prov} debit on ${shortDateLabel}`);
      }
      if (item.category === "Insurance") {
        const prem = formatINR(item.premium ?? item.amount);
        if (riskDetail?.type === "grace") {
          return clampWords(`Pay ${prem} to ${prov} before grace ends`);
        }
        if (riskDetail?.type === "lapsed") {
          return clampWords(`Contact ${prov} to revive policy now`);
        }
        if (riskDetail?.type === "expiring_soon") {
          return clampWords(`Renew ${prov} policy by ${shortDateLabel}`);
        }
        return clampWords(`Keep ${prov} policy active till ${shortDateLabel}`);
      }
      if (item.category === "Income") {
        if (item.incomeStatus === "credited") {
          return clampWords(`Verify ${amt} credit from ${prov}`);
        }
        return clampWords(`Confirm ${amt} credit on ${shortDateLabel}`);
      }
      if (item.category === "Investment") {
        return clampWords(`Review ${prov} portfolio this quarter`);
      }
      if (item.category === "Liability") {
        return clampWords(`Check ${prov} loan balance and rate`);
      }
      return clampWords(`Keep ${prov} asset record updated`);
    }
  },
  hi: {
    logoAria: "\u0938\u093E\u0930\u0925\u0940",
    logoHomeAria: "\u0938\u093E\u0930\u0925\u0940 \u092E\u0941\u0916\u094D\u092F \u092A\u0943\u0937\u094D\u0920 \u092A\u0930 \u091C\u093E\u090F\u0902",
    householdName: "\u0936\u0930\u094D\u092E\u093E \u092A\u0930\u093F\u0935\u093E\u0930",
    membersCountLabel: (count) => `${count}`,
    householdButtonAria: "\u0936\u0930\u094D\u092E\u093E \u092A\u0930\u093F\u0935\u093E\u0930 \u0938\u094D\u0935\u093F\u091A\u0930 \u0916\u094B\u0932\u0947\u0902",
    switcherAllFamily: "\u092A\u0942\u0930\u093E \u0936\u0930\u094D\u092E\u093E \u092A\u0930\u093F\u0935\u093E\u0930",
    switcherManageFamily: "\u092A\u0930\u093F\u0935\u093E\u0930 \u0914\u0930 \u092E\u0948\u092A \u0926\u0947\u0916\u0947\u0902",
    switcherMembersHeading: "\u0938\u0926\u0938\u094D\u092F \u0915\u0947 \u0905\u0928\u0941\u0938\u093E\u0930 \u0939\u094B\u092E \u092B\u093C\u093F\u0932\u094D\u091F\u0930 \u0915\u0930\u0947\u0902",
    currencySymbol: "\u20B9",
    percentSymbol: "%",
    metaSeparator: "\xB7",
    bulletSeparator: "\xB7",
    maskedPrefix: "\u2022\u2022",
    quoteOpen: "\u201C",
    quoteClose: "\u201D",
    langEn: "EN",
    langHi: "\u0939\u093F\u0902\u0926\u0940",
    langToggleAria: "\u092D\u093E\u0937\u093E \u0905\u0902\u0917\u094D\u0930\u0947\u091C\u093C\u0940 \u0914\u0930 \u0939\u093F\u0902\u0926\u0940 \u0915\u0947 \u092C\u0940\u091A \u092C\u0926\u0932\u0947\u0902",
    tabs: {
      home: "\u0939\u094B\u092E",
      family: "\u092A\u0930\u093F\u0935\u093E\u0930",
      inbox: "\u0907\u0928\u092C\u0949\u0915\u094D\u0938",
      ask: "\u092A\u0942\u091B\u0947\u0902"
    },
    landing: {
      heroHeadline: "\u0915\u094B\u0908 \u092C\u0915\u093E\u092F\u093E \u0928\u0939\u0940\u0902 \u091B\u0942\u091F\u0947\u0917\u093E\u0964 \u0915\u094B\u0908 \u092A\u0948\u0938\u093E \u0928\u0939\u0940\u0902 \u0921\u0942\u092C\u0947\u0917\u093E\u0964",
      heroSubline: "\u0938\u093E\u0930\u0925\u0940 \u0906\u092A\u0915\u0947 \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u092C\u093F\u0932, \u0932\u094B\u0928 \u0914\u0930 \u0906\u092F \u092A\u0922\u093C\u0924\u093E \u0939\u0948 \u0914\u0930 \u0926\u093F\u0928 \u092A\u0939\u0932\u0947 \u092C\u0924\u093E \u0926\u0947\u0924\u093E \u0939\u0948 \u0915\u093F \u0915\u093F\u0938 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u092A\u0948\u0938\u0947 \u0915\u092E \u092A\u0921\u093C\u0947\u0902\u0917\u0947\u0964",
      openSaarthiCta: "\u0936\u0941\u0930\u0942 \u0915\u0930\u0947\u0902",
      howItWorksCta: "\u092F\u0939 \u0915\u0948\u0938\u0947 \u0915\u093E\u092E \u0915\u0930\u0924\u093E \u0939\u0948",
      previewLabel: "\u0932\u093E\u0907\u0935 \u092A\u0930\u093F\u0935\u093E\u0930 \u0938\u094D\u0925\u093F\u0924\u093F",
      previewOpenHint: "\u092A\u0942\u0930\u093E \u0935\u093F\u0935\u0930\u0923 \u0916\u094B\u0932\u0947\u0902",
      storiesAria: "\u092D\u0941\u0917\u0924\u093E\u0928 \u0915\u094D\u092F\u094B\u0902 \u091A\u0942\u0915\u0924\u0947 \u0939\u0948\u0902",
      storyOneTitle: "\u092C\u0940\u092E\u093E \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E \u091B\u0942\u091F \u0917\u092F\u093E\u0964 \u091A\u0947\u0915 \u0932\u094C\u091F \u0906\u092F\u093E\u0964",
      storyOneBody: "\u092A\u0948\u0938\u093E \u0926\u0942\u0938\u0930\u0947 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u092A\u0921\u093C\u093E \u0925\u093E\u0964",
      storyTwoTitle: "\u0906\u092A\u0915\u093E Google Cloud \u092C\u093F\u0932: \u0915\u093E\u0930\u094D\u0921 \u0905\u0938\u094D\u0935\u0940\u0915\u093E\u0930, \u0938\u093E\u0907\u091F \u092C\u0902\u0926 \u0939\u094B \u0917\u0908\u0964",
      storyTwoBody: "\u092A\u0948\u0938\u093E \u0926\u0942\u0938\u0930\u0947 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u092A\u0921\u093C\u093E \u0925\u093E\u0964",
      howItWorksHeading: "\u092F\u0939 \u0915\u0948\u0938\u0947 \u0915\u093E\u092E \u0915\u0930\u0924\u093E \u0939\u0948",
      steps: [
        {
          title: "\u092A\u0922\u093C\u0947\u0902",
          body: "Gemini \u092C\u093F\u0932, \u0938\u094D\u091F\u0947\u091F\u092E\u0947\u0902\u091F \u0914\u0930 \u0938\u0902\u0926\u0947\u0936 \u092A\u0922\u093C\u0924\u093E \u0939\u0948"
        },
        {
          title: "\u092A\u0942\u0930\u094D\u0935\u093E\u0928\u0941\u092E\u093E\u0928",
          body: "\u0915\u094B\u0921 \u0926\u093F\u0928-\u092A\u094D\u0930\u0924\u093F\u0926\u093F\u0928 \u0939\u0930 \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0916\u093E\u0924\u0947 \u0915\u0940 \u091C\u093E\u0902\u091A \u0915\u0930\u0924\u093E \u0939\u0948"
        },
        {
          title: "\u0924\u0948\u092F\u093E\u0930\u0940",
          body: "\u090F\u0915 \u0915\u0926\u092E \u0914\u0930 \u092D\u0947\u091C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0938\u0902\u0926\u0947\u0936 \u0924\u0948\u092F\u093E\u0930; \u092B\u0948\u0938\u0932\u093E \u0906\u092A\u0915\u093E"
        }
      ],
      trustItems: [
        "AI \u0938\u0947 \u092A\u0939\u0932\u0947 \u0916\u093E\u0924\u093E \u0928\u0902\u092C\u0930 \u092E\u093E\u0938\u094D\u0915 \u0939\u094B\u0924\u0947 \u0939\u0948\u0902",
        "\u0906\u0902\u0915\u0921\u093C\u0947 \u0915\u094B\u0921 \u0924\u092F \u0915\u0930\u0924\u093E \u0939\u0948, AI \u0928\u0939\u0940\u0902",
        "\u0938\u093E\u0930\u0925\u0940 \u0915\u092D\u0940 \u092A\u0948\u0938\u093E \u091F\u094D\u0930\u093E\u0902\u0938\u092B\u0930 \u0928\u0939\u0940\u0902 \u0915\u0930\u0924\u093E"
      ],
      footerAttribution: "Built with Gemini on Google AI Studio",
      eyebrow: "\u092D\u093E\u0930\u0924\u0940\u092F \u092A\u0930\u093F\u0935\u093E\u0930\u094B\u0902 \u0915\u0947 \u0932\u093F\u090F AI \u092E\u0928\u0940 \u092C\u094D\u0930\u0947\u0928",
      seeHowLink: "\u0926\u0947\u0916\u0947\u0902 \u092F\u0939 \u0915\u0948\u0938\u0947 \u0915\u093E\u092E \u0915\u0930\u0924\u093E \u0939\u0948",
      mapCaption: "\u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u093E \u0939\u0930 \u092A\u0948\u0938\u093E, \u090F\u0915 \u092C\u094D\u0930\u0947\u0928 \u092E\u0947\u0902",
      storiesTitle: "\u0910\u0938\u093E \u0924\u092C \u0939\u094B\u0924\u093E \u0939\u0948 \u091C\u092C \u092A\u0948\u0938\u093E \u0917\u0932\u0924 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u092A\u0921\u093C\u093E \u0939\u094B\u0964",
      costTitle: "\u090F\u0915 \u0938\u093E\u0932 \u0915\u0940 \u091A\u0942\u0915\u0947\u0902 \u0938\u093E\u0930\u0925\u0940 \u0938\u0947 12 \u0917\u0941\u0928\u093E \u092E\u0939\u0902\u0917\u0940\u0964",
      costRows: [
        { label: "\u091A\u0947\u0915 \u092F\u093E \u0911\u091F\u094B-\u0921\u0947\u092C\u093F\u091F \u0930\u093F\u091F\u0930\u094D\u0928", detail: "\u092C\u0948\u0902\u0915 \u0936\u0941\u0932\u094D\u0915 + GST", amount: "\u20B9590" },
        { label: "\u0939\u094B\u092E \u0932\u094B\u0928 EMI \u091A\u0942\u0915\u0940", detail: "\u092C\u0948\u0902\u0915 + \u0932\u0947\u0902\u0921\u0930 \u0936\u0941\u0932\u094D\u0915 + \u0926\u0902\u0921 \u092C\u094D\u092F\u093E\u091C", amount: "\u20B91,458" },
        { label: "\u0915\u094D\u0930\u0947\u0921\u093F\u091F \u0915\u093E\u0930\u094D\u0921 \u092C\u093F\u0932 \u0926\u0947\u0930 \u0938\u0947", detail: "\u0932\u0947\u091F \u092B\u0940\u0938 + 3.75% \u092E\u093E\u0938\u093F\u0915 \u092C\u094D\u092F\u093E\u091C + GST", amount: "\u20B93,968" }
      ],
      costTotal: "\u20B912,032",
      costTotalLabel: "\u0938\u093E\u0932 \u092E\u0947\u0902 \u0926\u094B \u092C\u093E\u0930 \u0910\u0938\u093E \u0939\u0941\u0906 \u0924\u094B \u0928\u0941\u0915\u0938\u093E\u0928",
      costSaarthiPrice: "\u20B9999",
      costSaarthiLabel: "\u092A\u0942\u0930\u0947 \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0932\u093F\u090F \u0938\u093E\u0930\u0925\u0940, \u090F\u0915 \u0938\u093E\u0932",
      costFootnote: "\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u092C\u0948\u0902\u0915 \u0914\u0930 \u0932\u0947\u0902\u0921\u0930 \u0936\u0941\u0932\u094D\u0915, 18% GST \u0938\u0939\u093F\u0924; \u092C\u0948\u0902\u0915 \u0915\u0947 \u0905\u0928\u0941\u0938\u093E\u0930 \u0905\u0932\u0917\u0964",
      stackTitle: "Google AI \u092A\u0930 \u092C\u0928\u093E",
      stackItems: [
        { name: "Gemini", role: "\u092C\u093F\u0932, \u092E\u0947\u0932 \u0914\u0930 \u0938\u094D\u091F\u0947\u091F\u092E\u0947\u0902\u091F \u092A\u0922\u093C\u0924\u093E \u0939\u0948" },
        { name: "Agent Development Kit", role: "\u0906\u092A\u0915\u0947 \u0905\u092A\u0928\u0947 \u0906\u0902\u0915\u0921\u093C\u094B\u0902 \u0938\u0947 \u091C\u0935\u093E\u092C" },
        { name: "Google Search grounding", role: "\u092C\u0948\u0902\u0915 \u0914\u0930 RBI \u0928\u093F\u092F\u092E \u091C\u093E\u0902\u091A\u0924\u093E \u0939\u0948" },
        { name: "Gemini Live API", role: "\u0939\u093F\u0902\u0926\u0940 \u092F\u093E \u0905\u0902\u0917\u094D\u0930\u0947\u091C\u093C\u0940 \u092E\u0947\u0902 \u092C\u093E\u0924 \u0915\u0930\u0947\u0902" },
        { name: "Gmail API", role: "\u0938\u093F\u0930\u094D\u092B\u093C \u092A\u0922\u093C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F, \u092A\u0948\u0938\u0947 \u0935\u093E\u0932\u0947 \u092E\u0947\u0932" },
        { name: "Google AI Studio", role: "\u091C\u0939\u093E\u0902 \u0938\u093E\u0930\u0925\u0940 \u092C\u0928\u093E" }
      ],
      trustTitle: "\u0910\u0938\u093E \u092C\u0928\u093E \u0915\u093F \u092A\u0930\u093F\u0935\u093E\u0930 \u092D\u0930\u094B\u0938\u093E \u0915\u0930 \u0938\u0915\u0947\u0964",
      trustBodies: [
        "PAN, \u0906\u0927\u093E\u0930, \u0915\u093E\u0930\u094D\u0921 \u0914\u0930 \u0916\u093E\u0924\u093E \u0928\u0902\u092C\u0930 AI \u0915\u0947 \u092A\u0922\u093C\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u091B\u093F\u092A\u093E \u0926\u093F\u090F \u091C\u093E\u0924\u0947 \u0939\u0948\u0902\u0964",
        "\u0939\u0930 \u0930\u0941\u092A\u092F\u093E \u0915\u094B\u0921 \u0938\u0947 \u0917\u093F\u0928\u093E \u091C\u093E\u0924\u093E \u0939\u0948\u0964 AI \u0938\u093F\u0930\u094D\u092B\u093C \u0938\u092E\u091D\u093E\u0924\u093E \u0939\u0948\u0964",
        "\u0938\u093E\u0930\u0925\u0940 \u0915\u0926\u092E \u0914\u0930 \u0938\u0902\u0926\u0947\u0936 \u0924\u0948\u092F\u093E\u0930 \u0915\u0930\u0924\u093E \u0939\u0948\u0964 \u092B\u093C\u0948\u0938\u0932\u093E \u0906\u092A\u0915\u093E\u0964"
      ],
      closeTitle: "\u0905\u092A\u0928\u0947 \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0905\u0917\u0932\u0947 30 \u0926\u093F\u0928 \u0926\u0947\u0916\u0947\u0902\u0964"
    },
    relations: {
      you: "\u0906\u092A",
      spouse: "\u091C\u0940\u0935\u0928\u0938\u093E\u0925\u0940",
      papa: "\u092A\u093F\u0924\u093E",
      mummy: "\u092E\u093E\u0924\u093E",
      son_student: "\u092C\u0947\u091F\u093E, \u091B\u093E\u0924\u094D\u0930"
    },
    heroNeedsYouBefore: (count, weekday) => `${weekday} \u0938\u0947 \u092A\u0939\u0932\u0947 ${count} \u0915\u093E\u092E \u091C\u093C\u0930\u0942\u0930\u0940 \u0939\u0948\u0902`,
    heroNeedsYouToday: (count) => `\u0906\u091C ${count} \u0915\u093E\u092E \u091C\u093C\u0930\u0942\u0930\u0940 \u0939\u0948\u0902`,
    heroAllCovered: "\u0905\u0917\u0932\u0947 30 \u0926\u093F\u0928 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0939\u0948\u0902",
    homeEmptyTitle: "\u0905\u092A\u0928\u0947 \u0905\u0917\u0932\u0947 30 \u0926\u093F\u0928 \u0926\u0947\u0916\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u092A\u0939\u0932\u093E \u092C\u093F\u0932 \u092F\u093E \u0938\u094D\u091F\u0947\u091F\u092E\u0947\u0902\u091F \u091C\u094B\u0921\u093C\u0947\u0902",
    tightestAccountLine: (accountLabel, last4, formattedAmount, formattedDate) => `${accountLabel} \u2022\u2022${last4}: ${formattedDate} \u0915\u094B ${formattedAmount}`,
    heroLowestAccount: (accountLabel, formattedAmount, formattedDate) => `${accountLabel} \u092E\u0947\u0902 \u0938\u092C\u0938\u0947 \u0915\u092E \u092C\u0948\u0932\u0947\u0902\u0938 ${formattedDate} \u0915\u094B ${formattedAmount}`,
    heroLowestHousehold: (formattedAmount, formattedDate) => `\u0938\u092C\u0938\u0947 \u0915\u092E \u092C\u0948\u0932\u0947\u0902\u0938 ${formattedDate} \u0915\u094B ${formattedAmount}`,
    filteringByMember: (memberName, relation) => `${memberName} (${relation}) \u0915\u0947 \u0906\u0907\u091F\u092E`,
    showAllFamily: "\u092A\u0942\u0930\u093E \u092A\u0930\u093F\u0935\u093E\u0930 \u0926\u0947\u0916\u0947\u0902",
    doThisFirstTitle: "\u0938\u092C\u0938\u0947 \u092A\u0939\u0932\u0947 \u092F\u0939 \u0915\u0930\u0947\u0902",
    next30DaysTitle: "\u0905\u0917\u0932\u0947 30 \u0926\u093F\u0928",
    moneyInLabel: "\u0906\u0928\u0947 \u0935\u093E\u0932\u093E (30 \u0926\u093F\u0928)",
    moneyOutLabel: "\u091C\u093E\u0928\u0947 \u0935\u093E\u0932\u093E (30 \u0926\u093F\u0928)",
    lowestPointLabel: "\u0938\u092C\u0938\u0947 \u0915\u0921\u093C\u093E \u0916\u093E\u0924\u093E",
    allAccountsBalance: (formattedAmount) => `4 \u0916\u093E\u0924\u0947 \xB7 ${formattedAmount}`,
    editBalancesLink: "\u092C\u0948\u0932\u0947\u0902\u0938 \u092C\u0926\u0932\u0947\u0902",
    netWorthShort: "\u0928\u0947\u091F \u0935\u0930\u094D\u0925",
    addDocumentButton: "\u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C \u091C\u094B\u0921\u093C\u0947\u0902",
    addDocumentCollapse: "\u092C\u0902\u0926 \u0915\u0930\u0947\u0902",
    closeSheetAria: "\u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C \u0936\u0940\u091F \u092C\u0902\u0926 \u0915\u0930\u0947\u0902",
    readerSubtitle: "\u0905\u0902\u0917\u094D\u0930\u0947\u091C\u093C\u0940 \u092F\u093E \u0939\u093F\u0902\u0926\u0940 \u092E\u0947\u0902 SMS, \u0908\u092E\u0947\u0932, \u0938\u094D\u091F\u0947\u091F\u092E\u0947\u0902\u091F \u092F\u093E \u0928\u094B\u091F\u093F\u0938 \u092A\u0947\u0938\u094D\u091F \u0915\u0930\u0947\u0902\u0964",
    pastePlaceholder: "\u0915\u094B\u0908 \u092D\u0940 \u092C\u0948\u0902\u0915 SMS, \u0908\u090F\u092E\u0906\u0908 \u0905\u0932\u0930\u094D\u091F, \u0938\u0948\u0932\u0930\u0940 \u0908\u092E\u0947\u0932, \u092C\u0940\u092E\u093E \u0928\u094B\u091F\u093F\u0938 \u092F\u093E \u0938\u094D\u091F\u0947\u091F\u092E\u0947\u0902\u091F \u092A\u0947\u0938\u094D\u091F \u0915\u0930\u0947\u0902...",
    pasteAria: "\u092A\u0922\u093C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0935\u093F\u0924\u094D\u0924\u0940\u092F \u0938\u0902\u0926\u0947\u0936 \u092A\u0947\u0938\u094D\u091F \u0915\u0930\u0947\u0902",
    inboxTitle: "\u0907\u0928\u092C\u0949\u0915\u094D\u0938",
    unreadMessagesHeading: "\u0905\u092A\u0920\u093F\u0924 \u092A\u0948\u0938\u0947 \u0915\u0947 \u0938\u0902\u0926\u0947\u0936",
    unreadCountTag: (count) => `${count} \u0905\u092A\u0920\u093F\u0924`,
    noUnreadTitle: "\u0938\u092D\u0940 \u0938\u0902\u0926\u0947\u0936 \u092A\u0922\u093C\u0947 \u091C\u093E \u091A\u0941\u0915\u0947 \u0939\u0948\u0902",
    noUnreadBody: "\u0928\u092F\u093E SMS, \u0908\u092E\u0947\u0932 \u092F\u093E \u0928\u094B\u091F\u093F\u0938 \u091C\u094B\u0921\u093C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C \u091C\u094B\u0921\u093C\u0947\u0902 \u092A\u0930 \u091F\u0948\u092A \u0915\u0930\u0947\u0902\u0964",
    readHistoryHeading: "\u092A\u0922\u093C\u0947 \u0917\u090F",
    readHistoryItems: (count) => `${count} \u0906\u0907\u091F\u092E \u0928\u093F\u0915\u093E\u0932\u0947 \u0917\u090F`,
    readHistoryEmpty: "\u092A\u0922\u093C\u0947 \u0917\u090F \u0938\u0902\u0926\u0947\u0936 \u0905\u092A\u0928\u0940 \u092A\u094D\u0930\u093E\u0907\u0935\u0947\u0938\u0940 \u0930\u0938\u0940\u0926 \u0915\u0947 \u0938\u093E\u0925 \u092F\u0939\u093E\u0902 \u0926\u093F\u0916\u0947\u0902\u0917\u0947\u0964",
    readButton: "\u092A\u0922\u093C\u0947\u0902",
    readingButton: "\u092A\u0922\u093C \u0930\u0939\u093E \u0939\u0948...",
    clearInputButton: "\u0938\u093E\u092B\u093C \u0915\u0930\u0947\u0902",
    clearAllButton: "\u0938\u092D\u0940 \u0939\u091F\u093E\u090F\u0902",
    emptyInputError: "\u092A\u0922\u093C\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u0915\u094B\u0908 \u0938\u0902\u0926\u0947\u0936 \u092A\u0947\u0938\u094D\u091F \u0915\u0930\u0947\u0902\u0964",
    readGenericError: "\u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C \u0905\u092D\u0940 \u092A\u0922\u093C\u093E \u0928\u0939\u0940\u0902 \u091C\u093E \u0938\u0915\u093E\u0964 \u0915\u0943\u092A\u092F\u093E \u092B\u093F\u0930 \u092A\u094D\u0930\u092F\u093E\u0938 \u0915\u0930\u0947\u0902\u0964",
    retryButton: "\u092B\u093F\u0930 \u092A\u094D\u0930\u092F\u093E\u0938 \u0915\u0930\u0947\u0902",
    connectGmailButton: "Gmail \u091C\u094B\u0921\u093C\u0947\u0902",
    readMyGmailButton: "\u092E\u0947\u0930\u093E Gmail \u092A\u0922\u093C\u0947\u0902",
    resumeGmailButton: "\u091C\u093E\u0930\u0940 \u0930\u0916\u0947\u0902",
    connectingGmailButton: "\u091C\u0941\u0921\u093C \u0930\u0939\u093E \u0939\u0948...",
    disconnectGmailLink: "Gmail \u0939\u091F\u093E\u090F\u0902",
    refreshGmailButton: "\u092E\u0947\u0930\u093E Gmail \u092A\u0922\u093C\u0947\u0902",
    gmailSectionTitle: "Gmail",
    gmailSectionSubtitle: "\u092A\u093F\u091B\u0932\u0947 6 \u092E\u0939\u0940\u0928\u094B\u0902 \u0915\u0947 \u0905\u0927\u093F\u0915\u0924\u092E 50 \u0908\u092E\u0947\u0932 (\u0915\u0947\u0935\u0932 \u092A\u0922\u093C\u0928\u0947 \u0915\u0940 \u0905\u0928\u0941\u092E\u0924\u093F)\u0964 \u092A\u0922\u093C\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u0938\u094D\u0925\u093E\u0928\u0940\u092F \u092B\u093C\u093F\u0932\u094D\u091F\u0930 \u0914\u0930 \u092E\u093E\u0938\u094D\u0915; \u0908\u092E\u0947\u0932 \u092C\u0949\u0921\u0940 \u0915\u092D\u0940 \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u094B\u0924\u0940\u0964",
    gmailConnectedAs: (email) => `\u091C\u0941\u0921\u093C\u093E \u0939\u0941\u0906 \xB7 ${email}`,
    gmailSearchingLabel: "\u092A\u093F\u091B\u0932\u0947 6 \u092E\u0939\u0940\u0928\u094B\u0902 \u0915\u0947 Gmail \u0938\u0902\u0926\u0947\u0936 \u091C\u093E\u0902\u091A \u0930\u0939\u0947 \u0939\u0948\u0902...",
    gmailProgressReading: (total, moneyEmails, itemsFound, skipped) => `${total} \u0908\u092E\u0947\u0932 \u092A\u0922\u093C\u0947: ${moneyEmails} \u092A\u0948\u0938\u0947 \u0915\u0947 \u0908\u092E\u0947\u0932, ${itemsFound} \u0906\u0907\u091F\u092E \u092E\u093F\u0932\u0947, ${skipped} \u091B\u094B\u0921\u093C\u0947 \u0917\u090F`,
    gmailProgressDone: (total, moneyEmails, itemsFound, skipped) => `${total} \u0908\u092E\u0947\u0932 \u092A\u0922\u093C\u0947: ${moneyEmails} \u092A\u0948\u0938\u0947 \u0915\u0947 \u0908\u092E\u0947\u0932, ${itemsFound} \u0906\u0907\u091F\u092E \u092E\u093F\u0932\u0947, ${skipped} \u091B\u094B\u0921\u093C\u0947 \u0917\u090F`,
    gmailProgressNone: "\u092A\u093F\u091B\u0932\u0947 6 \u092E\u0939\u0940\u0928\u094B\u0902 \u092E\u0947\u0902 \u0915\u094B\u0908 \u092A\u0948\u0938\u0947 \u0915\u093E \u0908\u092E\u0947\u0932 \u0928\u0939\u0940\u0902 \u092E\u093F\u0932\u093E\u0964",
    gmailPausedQuota: (seconds) => seconds > 0 ? `\u0930\u0941\u0915\u093E \u0939\u0941\u0906, Gemini \u0938\u0940\u092E\u093E \u092A\u0942\u0930\u0940\u0964 ${seconds} \u0938\u0947\u0915\u0902\u0921 \u092E\u0947\u0902 \u091C\u093E\u0930\u0940 \u0930\u0916\u0947\u0902` : "\u0930\u0941\u0915\u093E \u0939\u0941\u0906, Gemini \u0938\u0940\u092E\u093E \u092A\u0942\u0930\u0940\u0964 \u091C\u093E\u0930\u0940 \u0930\u0916\u0947\u0902 \u092A\u0930 \u091F\u0948\u092A \u0915\u0930\u0947\u0902",
    gmailPausedVoice: "\u0935\u0949\u0907\u0938 \u0916\u0941\u0932\u093E \u0939\u094B\u0928\u0947 \u0924\u0915 \u0930\u0941\u0915\u093E \u0939\u0941\u0906",
    gmailReadyToReadHint: "\u091C\u0941\u0921\u093C\u093E \u0939\u0941\u0906\u0964 \u0924\u0948\u092F\u093E\u0930 \u0939\u094B\u0928\u0947 \u092A\u0930 \u092E\u0947\u0930\u093E Gmail \u092A\u0922\u093C\u0947\u0902 \u092A\u0930 \u091F\u0948\u092A \u0915\u0930\u0947\u0902\u0964",
    gmailSkippedNotMoney: (count) => `${count} \u091B\u094B\u0921\u093C\u0947 \u0917\u090F, \u092A\u0948\u0938\u0947 \u0915\u0947 \u0908\u092E\u0947\u0932 \u0928\u0939\u0940\u0902`,
    gmailApiChip: "Gmail API",
    fromGmailTag: (sender, formattedDate) => `Gmail \u0938\u0947 \xB7 ${sender} \xB7 ${formattedDate}`,
    whoIsThisFor: "\u092F\u0939 \u0915\u093F\u0938\u0915\u0947 \u0932\u093F\u090F \u0939\u0948?",
    gmailErrorGeneric: "\u0905\u092D\u0940 Gmail \u0938\u0947 \u091C\u0941\u0921\u093C \u0928\u0939\u0940\u0902 \u0938\u0915\u093E\u0964 \u0915\u0943\u092A\u092F\u093E \u092B\u093F\u0930 \u092A\u094D\u0930\u092F\u093E\u0938 \u0915\u0930\u0947\u0902\u0964",
    gmailErrorPopupClosed: "\u092A\u0942\u0930\u093E \u0939\u094B\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 Google \u0938\u093E\u0907\u0928-\u0907\u0928 \u092C\u0902\u0926 \u0939\u094B \u0917\u092F\u093E\u0964",
    privacyNoPii: "\u0938\u094D\u0925\u093E\u0928\u0940\u092F \u091C\u093E\u0902\u091A \xB7 \u0915\u094B\u0908 \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932 \u0928\u0902\u092C\u0930 \u0928\u0939\u0940\u0902 \u092E\u093F\u0932\u093E",
    privacyMaskedSummary: (count) => `\u092A\u0922\u093C\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 ${count} \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932 \u0935\u093F\u0935\u0930\u0923 \u0938\u094D\u0925\u093E\u0928\u0940\u092F \u0930\u0942\u092A \u0938\u0947 \u091B\u093F\u092A\u093E\u090F \u0917\u090F`,
    privacyMaskedCompact: (count) => count > 0 ? `${count} \u091B\u093F\u092A\u093E\u090F \u0917\u090F` : "\u0915\u094B\u0908 ID \u0928\u0939\u0940\u0902",
    privacyShowMasked: "\u092E\u093E\u0938\u094D\u0915 \u0915\u093F\u092F\u093E \u091F\u0947\u0915\u094D\u0938\u094D\u091F \u0926\u0947\u0916\u0947\u0902",
    privacyHideMasked: "\u092E\u093E\u0938\u094D\u0915 \u091F\u0947\u0915\u094D\u0938\u094D\u091F \u091B\u093F\u092A\u093E\u090F\u0902",
    privacySentHeader: "Gemini \u0915\u094B \u092D\u0947\u091C\u093E \u0917\u092F\u093E \u0938\u091F\u0940\u0915 \u091F\u0947\u0915\u094D\u0938\u094D\u091F",
    privacyFields: {
      pan: "\u092A\u0948\u0928 (PAN)",
      card: "\u0915\u093E\u0930\u094D\u0921",
      aadhaar: "\u0906\u0927\u093E\u0930",
      phone: "\u092B\u093C\u094B\u0928",
      email: "\u0908\u092E\u0947\u0932",
      longNumber: "9+ \u0905\u0902\u0915 ID"
    },
    familyTitle: "\u0936\u0930\u094D\u092E\u093E \u092A\u0930\u093F\u0935\u093E\u0930",
    familyMapTitle: "\u092A\u0930\u093F\u0935\u093E\u0930 \u092E\u0928\u0940 \u092E\u0948\u092A",
    familyMapAria: "\u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0938\u0926\u0938\u094D\u092F\u094B\u0902, \u0916\u093E\u0924\u094B\u0902 \u0914\u0930 \u0928\u0915\u0926\u0940 \u092A\u094D\u0930\u0935\u093E\u0939 \u0915\u093E \u0907\u0902\u091F\u0930\u0948\u0915\u094D\u091F\u093F\u0935 \u0928\u0947\u091F\u0935\u0930\u094D\u0915 \u092E\u0948\u092A",
    familyMapHint: "\u0928\u0915\u0926\u0940 \u092A\u094D\u0930\u0935\u093E\u0939 \u092A\u0925 \u0926\u0947\u0916\u0928\u0947 \u0915\u093F\u0938\u0940 \u0928\u094B\u0921 \u092A\u0930 \u0939\u094B\u0935\u0930 \u092F\u093E \u091F\u0948\u092A \u0915\u0930\u0947\u0902 \xB7 30 \u0926\u093F\u0928 \u091A\u0932\u093E\u0928\u0947 \u0928\u0940\u091A\u0947 \u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0930\u0947\u0902",
    familyMapPinHint: "\u0916\u0940\u0902\u091A\u0915\u0930 \u0926\u0947\u0916\u0947\u0902 \xB7 \u0906\u0907\u091F\u092E \u0928\u093E\u092E \u0915\u0947 \u0932\u093F\u090F \u091C\u093C\u0942\u092E \u0915\u0930\u0947\u0902",
    familyMapEmpty: "\u092E\u0948\u092A \u0915\u0947 \u0932\u093F\u090F \u0905\u092D\u0940 \u0915\u094B\u0908 \u0938\u0915\u094D\u0930\u093F\u092F \u0935\u093F\u0924\u094D\u0924\u0940\u092F \u0906\u0907\u091F\u092E \u0928\u0939\u0940\u0902 \u0939\u0948\u0964",
    familyMapFitButton: "\u092B\u093C\u093F\u091F \u0915\u0930\u0947\u0902",
    familyMapClearFocus: "\u0938\u093E\u092B\u093C \u0915\u0930\u0947\u0902",
    familyMapFilterAll: "\u0938\u092D\u0940",
    familyMapFilterAtRisk: "\u0915\u0947\u0935\u0932 \u091C\u094B\u0916\u093F\u092E",
    showOnMapButton: "\u092E\u0948\u092A \u092A\u0930 \u0926\u0947\u0916\u0947\u0902",
    openFamilyMapLink: "\u092A\u0930\u093F\u0935\u093E\u0930 \u092E\u0948\u092A \u0916\u094B\u0932\u0947\u0902",
    prepareMessageAction: "\u0938\u0902\u0926\u0947\u0936 \u0924\u0948\u092F\u093E\u0930 \u0915\u0930\u0947\u0902",
    seeItOnMapAction: "\u092E\u0948\u092A \u092A\u0930 \u0926\u0947\u0916\u0947\u0902",
    copyMessageButton: "\u0915\u0949\u092A\u0940 \u0915\u0930\u0947\u0902",
    copiedMessageLabel: "\u0915\u0949\u092A\u0940 \u0939\u094B \u0917\u092F\u093E",
    whyAtRiskLabel: "\u091C\u094B\u0916\u093F\u092E \u0915\u094D\u092F\u094B\u0902 \u0939\u0948",
    suggestedMoveLabel: "\u0938\u0941\u091D\u093E\u092F\u093E \u0917\u092F\u093E \u0915\u0926\u092E",
    buildPreparedMessage: (title, amountStr, actionLine) => `${title} (${amountStr}) \u0915\u0947 \u0932\u093F\u090F \u092F\u093E\u0926 \u0926\u093F\u0932\u093E\u0928\u093E: ${actionLine}\u0964`,
    familyMapMore: (count) => `+${count} \u0914\u0930`,
    familyMapLegend: {
      income: "\u0906\u092F",
      due: "\u092C\u0915\u093E\u092F\u093E",
      atRisk: "\u091C\u094B\u0916\u093F\u092E \u092E\u0947\u0902",
      dueSoon: "7 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0926\u0947\u092F",
      suggestedMove: "\u092C\u091A\u093E\u0935 \u0938\u0902\u0915\u0947\u0924",
      person: "\u0935\u094D\u092F\u0915\u094D\u0924\u093F",
      account: "\u0916\u093E\u0924\u093E (\u0918\u0947\u0930\u093E = 30 \u0926\u093F\u0928 \u0915\u093E \u0915\u0935\u0930)",
      item: "\u092A\u0948\u0938\u0947 \u0915\u0940 \u091A\u0940\u091C\u093C"
    },
    familyMapRescueLabel: (formattedAmount, shortDayLabel, isToday) => isToday ? `\u0906\u091C ${formattedAmount} \u092D\u0947\u091C\u0947\u0902` : `${shortDayLabel} \u0924\u0915 ${formattedAmount} \u092D\u0947\u091C\u0947\u0902`,
    familyMapRescueCaption: (fromAccountLabel, toAccountLabel, formattedAmount, shortDayLabel, isToday) => isToday ? `\u092C\u091A\u093E\u0935 \u0938\u0902\u0915\u0947\u0924: \u0906\u091C ${fromAccountLabel} \u0938\u0947 ${toAccountLabel} \u092E\u0947\u0902 ${formattedAmount}` : `\u092C\u091A\u093E\u0935 \u0938\u0902\u0915\u0947\u0924: ${shortDayLabel} \u0924\u0915 ${fromAccountLabel} \u0938\u0947 ${toAccountLabel} \u092E\u0947\u0902 ${formattedAmount}`,
    familyMapTooltip: {
      paidFrom: "\u092D\u0941\u0917\u0924\u093E\u0928 \u0916\u093E\u0924\u093E",
      creditedTo: "\u091C\u092E\u093E \u0916\u093E\u0924\u093E",
      dueDate: "\u0926\u0947\u092F \u0924\u093F\u0925\u093F",
      balance: "\u092C\u0948\u0932\u0947\u0902\u0938",
      lowest30d: "30 \u0926\u093F\u0928 \u0928\u094D\u092F\u0942\u0928\u0924\u092E",
      status: "\u0938\u094D\u0925\u093F\u0924\u093F",
      unassigned: "\u091A\u092F\u0928\u093F\u0924 \u0928\u0939\u0940\u0902",
      rescued: "\u091F\u094D\u0930\u093E\u0902\u0938\u092B\u0930 \u0938\u0947 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924",
      short30d: "30 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0915\u092E\u0940",
      covered30d: "30 \u0926\u093F\u0928 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924",
      covers30dPct: (pct) => `30 \u0926\u093F\u0928 \u0915\u0947 ${pct}% \u0926\u0947\u092F \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924`,
      itemsCount: (n) => `${n} \u0906\u0907\u091F\u092E`,
      accountsCount: (n) => `${n} \u0916\u093E\u0924\u0947`
    },
    familyMapScrubber: {
      ariaLabel: "30-\u0926\u093F\u0928 \u092A\u0942\u0930\u094D\u0935\u093E\u0928\u0941\u092E\u093E\u0928 \u091F\u093E\u0907\u092E\u0932\u093E\u0907\u0928 \u0938\u094D\u0932\u093E\u0907\u0921\u0930",
      playAria: "30-\u0926\u093F\u0928 \u092A\u0942\u0930\u094D\u0935\u093E\u0928\u0941\u092E\u093E\u0928 \u091A\u0932\u093E\u090F\u0902",
      pauseAria: "30-\u0926\u093F\u0928 \u092A\u0942\u0930\u094D\u0935\u093E\u0928\u0941\u092E\u093E\u0928 \u0930\u094B\u0915\u0947\u0902",
      todayLabel: "\u0906\u091C",
      plus30Label: "+30 \u0926\u093F\u0928",
      dayOffsetTag: (days, formattedDate) => days === 0 ? `\u0906\u091C \xB7 ${formattedDate}` : `+${days} \u0926\u093F\u0928 \xB7 ${formattedDate}`,
      rescueDayTag: (fromLabel, toLabel, formattedAmount) => `\u092C\u091A\u093E\u0935: ${fromLabel} \u2192 ${toLabel} (${formattedAmount})`,
      shortDayTag: (accountLabel, formattedAmount) => `${accountLabel} \u092E\u0947\u0902 ${formattedAmount} \u0915\u0940 \u0915\u092E\u0940`,
      calmDayTag: (formattedDate) => `\u092A\u0942\u0930\u094D\u0935\u093E\u0928\u0941\u092E\u093E\u0928 \xB7 ${formattedDate}`
    },
    familyMapAccountShortCaption: (accountLabel, shortAmount, weekday) => `${accountLabel}: ${weekday} \u0915\u094B ${shortAmount} \u0915\u092E`,
    familyMapAccountOkCaption: (accountLabel, lowestAmount) => `${accountLabel}: \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \xB7 \u0928\u094D\u092F\u0942\u0928\u0924\u092E ${lowestAmount}`,
    familyMapMemberCaption: (memberName, itemCount, totalAmount) => `${memberName}: ${itemCount} \u0906\u0907\u091F\u092E \xB7 ${totalAmount}`,
    familyMapItemCaption: (title, amount, dateStr, statusLabel) => `${title}: ${dateStr} \u0915\u094B ${amount} \xB7 ${statusLabel}`,
    memberAccountsHeading: "\u092C\u0948\u0902\u0915 \u0916\u093E\u0924\u0947",
    memberNoAccounts: "\u0915\u094B\u0908 \u091C\u0941\u0921\u093C\u093E \u092C\u0948\u0902\u0915 \u0916\u093E\u0924\u093E \u0928\u0939\u0940\u0902",
    memberItemsHeading: "\u0938\u0902\u092C\u0926\u094D\u0927 \u0906\u0907\u091F\u092E",
    memberNoItems: "\u0915\u094B\u0908 \u0906\u0917\u093E\u092E\u0940 \u0906\u0907\u091F\u092E \u0928\u0939\u0940\u0902",
    viewMemberOnHome: (name) => `\u0939\u094B\u092E \u092A\u0930 ${name} \u0915\u0947 \u0906\u0907\u091F\u092E \u0926\u0947\u0916\u0947\u0902`,
    editAccountBalanceAria: (accountLabel) => `${accountLabel} \u0915\u093E \u092C\u0948\u0932\u0947\u0902\u0938 \u092C\u0926\u0932\u0947\u0902`,
    whichAccountPays: "\u0915\u093F\u0938 \u0916\u093E\u0924\u0947 \u0938\u0947 \u092D\u0941\u0917\u0924\u093E\u0928 \u0939\u094B\u0917\u093E?",
    whichAccountReceives: "\u0915\u093F\u0938 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u0906\u090F\u0917\u093E?",
    cardFromAccount: (itemLabel, accountLabel) => `${itemLabel} \xB7 ${accountLabel} \u0938\u0947`,
    cardToAccount: (itemLabel, accountLabel) => `${itemLabel} \xB7 ${accountLabel} \u092E\u0947\u0902`,
    possessiveTitle: (ownerShort, itemShort) => `${ownerShort} \u0915\u093E ${itemShort}`,
    accountDisplayName: (holderShort, bank) => `${holderShort} \u0915\u093E ${bank}`,
    filters: {
      all: "\u0938\u092D\u0940",
      at_risk: "\u091C\u094B\u0916\u093F\u092E \u092E\u0947\u0902",
      dues: "\u092C\u0915\u093E\u092F\u093E",
      income: "\u0906\u092F",
      investments: "\u0928\u093F\u0935\u0947\u0936",
      assets_loans: "\u0938\u0902\u092A\u0924\u094D\u0924\u093F \u0935 \u0932\u094B\u0928",
      insurance: "\u092C\u0940\u092E\u093E"
    },
    itemsHeading: "\u0938\u092D\u0940 \u0906\u0907\u091F\u092E",
    itemsCount: (count) => `${count} \u0906\u0907\u091F\u092E`,
    emptyFilterTitle: "\u0907\u0938 \u0938\u0942\u091A\u0940 \u092E\u0947\u0902 \u0915\u094B\u0908 \u0906\u0907\u091F\u092E \u0928\u0939\u0940\u0902",
    emptyFilterBody: "\u0926\u0942\u0938\u0930\u093E \u092B\u093C\u093F\u0932\u094D\u091F\u0930 \u091A\u0941\u0928\u0947\u0902 \u092F\u093E \u0928\u092F\u093E \u0938\u0902\u0926\u0947\u0936 \u091C\u094B\u0921\u093C\u0947\u0902\u0964",
    emptyAllTitle: "\u0905\u092D\u0940 \u0915\u094B\u0908 \u0935\u093F\u0924\u094D\u0924\u0940\u092F \u0906\u0907\u091F\u092E \u0928\u0939\u0940\u0902",
    emptyAllBody: "SMS, \u0908\u092E\u0947\u0932 \u092F\u093E \u0928\u094B\u091F\u093F\u0938 \u092A\u0922\u093C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C \u091C\u094B\u0921\u093C\u0947\u0902 \u092A\u0930 \u091F\u0948\u092A \u0915\u0930\u0947\u0902\u0964",
    markPaid: "\u092D\u0941\u0917\u0924\u093E\u0928 \u0939\u094B \u0917\u092F\u093E",
    markUnpaid: "\u092D\u0941\u0917\u0924\u093E\u0928 \u0939\u091F\u093E\u090F\u0902",
    deleteItem: "\u0939\u091F\u093E\u090F\u0902",
    showDetails: "\u0938\u094D\u0930\u094B\u0924 \u0935 \u0935\u093F\u0935\u0930\u0923",
    hideDetails: "\u0935\u093F\u0935\u0930\u0923 \u091B\u093F\u092A\u093E\u090F\u0902",
    sourceQuotesTitle: "\u092E\u0942\u0932 \u0938\u0902\u0926\u0947\u0936 \u0938\u0947 \u0909\u0926\u094D\u0927\u0930\u0923",
    amountQuoteLabel: "\u0930\u093E\u0936\u093F \u0909\u0926\u094D\u0927\u0930\u0923",
    dateQuoteLabel: "\u0924\u093E\u0930\u0940\u0916 \u0909\u0926\u094D\u0927\u0930\u0923",
    confidenceLabel: "\u0935\u093F\u0936\u094D\u0935\u0938\u0928\u0940\u092F\u0924\u093E",
    autoDebitYes: "\u0911\u091F\u094B-\u0921\u0947\u092C\u093F\u091F \u091A\u093E\u0932\u0942",
    autoDebitNo: "\u092E\u0948\u0928\u094D\u092F\u0941\u0905\u0932 \u092D\u0941\u0917\u0924\u093E\u0928",
    bouncedLabel: "\u091B\u0942\u091F \u0917\u0908",
    currentValueLabel: "\u0935\u0930\u094D\u0924\u092E\u093E\u0928 \u092E\u0942\u0932\u094D\u092F",
    outstandingLabel: "\u092C\u0915\u093E\u092F\u093E \u0930\u093E\u0936\u093F",
    interestRateLabel: "\u092C\u094D\u092F\u093E\u091C \u0926\u0930",
    emiLabel: "\u092E\u093E\u0938\u093F\u0915 EMI",
    coverLabel: "\u092C\u0940\u092E\u093E \u0915\u0935\u0930",
    premiumLabel: "\u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E",
    expiryLabel: "\u092A\u0949\u0932\u093F\u0938\u0940 \u0938\u092E\u093E\u092A\u094D\u0924\u093F",
    incomeStatusLabel: "\u0915\u094D\u0930\u0947\u0921\u093F\u091F \u0938\u094D\u0925\u093F\u0924\u093F",
    categories: {
      Income: "\u0906\u092F",
      Due: "\u092C\u0915\u093E\u092F\u093E",
      Investment: "\u0928\u093F\u0935\u0947\u0936",
      Asset: "\u0938\u0902\u092A\u0924\u094D\u0924\u093F",
      Liability: "\u0932\u094B\u0928",
      Insurance: "\u092C\u0940\u092E\u093E"
    },
    frequencies: {
      once: "\u090F\u0915 \u092C\u093E\u0930",
      monthly: "\u092E\u093E\u0938\u093F\u0915",
      quarterly: "\u0924\u093F\u092E\u093E\u0939\u0940",
      yearly: "\u0935\u093E\u0930\u094D\u0937\u093F\u0915"
    },
    owners: {
      Self: "\u0938\u094D\u0935\u092F\u0902",
      Father: "\u092A\u093F\u0924\u093E",
      Mother: "\u092E\u093E\u0924\u093E",
      Child: "\u092C\u091A\u094D\u091A\u093E",
      Spouse: "\u091C\u0940\u0935\u0928\u0938\u093E\u0925\u0940"
    },
    incomeStatuses: {
      credited: "\u091C\u092E\u093E \u0939\u094B \u0917\u092F\u093E",
      expected: "\u0905\u092A\u0947\u0915\u094D\u0937\u093F\u0924"
    },
    statuses: {
      at_risk: "\u091C\u094B\u0916\u093F\u092E \u092E\u0947\u0902",
      due_soon: "\u091C\u0932\u094D\u0926 \u0926\u0947\u092F",
      on_track: "\u0938\u0939\u0940 \u0930\u093E\u0939 \u092A\u0930",
      paid: "\u092D\u0941\u0917\u0924\u093E\u0928 \u092A\u0942\u0930\u094D\u0923"
    },
    askTitle: "\u0938\u093E\u0930\u0925\u0940 \u0938\u0947 \u092A\u0942\u091B\u0947\u0902",
    askSubtitle: "\u0939\u0930 \u0930\u0941\u092A\u092F\u0947 \u0915\u093E \u0906\u0902\u0915\u0921\u093C\u093E \u0936\u0930\u094D\u092E\u093E \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0932\u093E\u0907\u0935 \u0916\u093E\u0924\u094B\u0902 \u0938\u0947 \u091C\u093E\u0902\u091A\u093E \u091C\u093E\u0924\u093E \u0939\u0948\u0964",
    askPlaceholder: "\u0915\u093F\u0938\u0940 \u092C\u0915\u093E\u092F\u093E, \u092C\u0948\u0932\u0947\u0902\u0938, \u091F\u094D\u0930\u093E\u0902\u0938\u092B\u0930 \u092F\u093E \u092C\u0948\u0902\u0915 \u0928\u093F\u092F\u092E \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u092A\u0942\u091B\u0947\u0902\u2026",
    askSendAria: "\u0938\u093E\u0930\u0925\u0940 \u0915\u094B \u0938\u0935\u093E\u0932 \u092D\u0947\u091C\u0947\u0902",
    askThinking: "\u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 \u0916\u093E\u0924\u0947 \u091C\u093E\u0902\u091A \u0930\u0939\u0947 \u0939\u0948\u0902\u2026",
    askSuggestions: [
      "Can Rajesh pay his LIC premium this week?",
      "What needs me before Monday?",
      "\u0915\u094D\u092F\u093E \u0907\u0938 \u092E\u0939\u0940\u0928\u0947 \u092A\u0948\u0938\u0947 \u0915\u092E \u092A\u0921\u093C\u0947\u0902\u0917\u0947?"
    ],
    askTraceAgent: (agentName) => `Agent: ${agentName}`,
    askTraceTools: (tools) => `Tools: ${tools.join(", ")}`,
    askGoogleSearchChip: "Google Search",
    askSourcesLabel: "\u0938\u094D\u0930\u094B\u0924",
    askVoiceOriginTag: "\u0935\u0949\u0907\u0938",
    askUnverifiedFallback: "\u092E\u0941\u091D\u0947 \u090F\u0915 \u092C\u093E\u0930 \u092B\u093F\u0930 \u0938\u0947 \u091C\u093E\u0902\u091A\u0928\u0947 \u0926\u0947\u0902",
    askErrorGeneric: "\u0905\u092D\u0940 \u0938\u093E\u0930\u0925\u0940 \u0938\u0947 \u0938\u0902\u092A\u0930\u094D\u0915 \u0928\u0939\u0940\u0902 \u0939\u094B \u092A\u093E\u092F\u093E\u0964 \u0915\u0943\u092A\u092F\u093E \u092B\u093F\u0930 \u0938\u0947 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u0947\u0902\u0964",
    askEmptyHint: "\u0928\u0940\u091A\u0947 \u0915\u094B\u0908 \u0938\u0935\u093E\u0932 \u091A\u0941\u0928\u0947\u0902 \u092F\u093E \u0905\u0902\u0917\u094D\u0930\u0947\u091C\u093C\u0940 \u092F\u093E \u0939\u093F\u0902\u0926\u0940 \u092E\u0947\u0902 \u092A\u0942\u091B\u0947\u0902\u0964",
    askClearChat: "\u091A\u0948\u091F \u0938\u093E\u092B\u093C \u0915\u0930\u0947\u0902",
    voiceFabAria: "\u0938\u093E\u0930\u0925\u0940 \u0938\u0947 \u092C\u093E\u0924 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u091F\u0948\u092A \u0915\u0930\u0947\u0902",
    voiceTapOrbAria: "\u092C\u093E\u0924 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u091F\u0948\u092A \u0915\u0930\u0947\u0902",
    voiceChipLabel: "Gemini Live",
    voiceFallbackChipLabel: "\u0935\u0949\u0907\u0938 (\u092B\u093C\u0949\u0932\u092C\u0948\u0915)",
    voiceTransportLabels: {
      ephemeral: "\u0921\u093E\u092F\u0930\u0947\u0915\u094D\u091F \u091F\u094B\u0915\u0928",
      ws_bridge: "\u0932\u093E\u0907\u0935",
      browser_fallback: "\u092C\u094D\u0930\u093E\u0909\u091C\u093C\u0930 \u0938\u094D\u092A\u0940\u091A"
    },
    playBriefingButton: "\u092E\u0947\u0930\u093E \u092C\u094D\u0930\u0940\u092B\u093F\u0902\u0917 \u0938\u0941\u0928\u0947\u0902",
    voiceStates: {
      idle: "\u092C\u093E\u0924 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u091F\u0948\u092A \u0915\u0930\u0947\u0902",
      connecting: "Gemini Live \u0938\u0947 \u091C\u0941\u0921\u093C \u0930\u0939\u0947 \u0939\u0948\u0902",
      listening: "\u0938\u0941\u0928 \u0930\u0939\u0947 \u0939\u0948\u0902",
      thinking: "\u0938\u094B\u091A \u0930\u0939\u0947 \u0939\u0948\u0902",
      speaking: "\u092C\u094B\u0932 \u0930\u0939\u0947 \u0939\u0948\u0902",
      muted: "\u092E\u094D\u092F\u0942\u091F",
      unavailable: "\u0935\u0949\u0907\u0938 \u0905\u092D\u0940 \u0909\u092A\u0932\u092C\u094D\u0927 \u0928\u0939\u0940\u0902 \u0939\u0948"
    },
    voiceControls: {
      mute: "\u092E\u094D\u092F\u0942\u091F",
      unmute: "\u0905\u0928\u092E\u094D\u092F\u0942\u091F",
      close: "\u091B\u094B\u091F\u093E \u0915\u0930\u0947\u0902",
      resume: "\u0935\u0949\u0907\u0938 \u0916\u094B\u0932\u0947\u0902",
      stop: "\u092C\u0902\u0926 \u0915\u0930\u0947\u0902"
    },
    voiceMicErrors: {
      denied: "\u090F\u0921\u094D\u0930\u0947\u0938 \u092C\u093E\u0930 \u092E\u0947\u0902 \u0907\u0938 \u0938\u093E\u0907\u091F \u0915\u0947 \u0932\u093F\u090F \u092E\u093E\u0907\u0915 \u0915\u0940 \u0905\u0928\u0941\u092E\u0924\u093F \u0926\u0947\u0902, \u092B\u093F\u0930 \u0926\u094B\u092C\u093E\u0930\u093E \u091F\u0948\u092A \u0915\u0930\u0947\u0902",
      frame_blocked: "\u092C\u093E\u0924 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0938\u093E\u0930\u0925\u0940 \u0915\u094B \u0928\u090F \u091F\u0948\u092C \u092E\u0947\u0902 \u0916\u094B\u0932\u0947\u0902",
      not_found: "\u0915\u094B\u0908 \u092E\u093E\u0907\u0915\u094D\u0930\u094B\u092B\u093C\u094B\u0928 \u0928\u0939\u0940\u0902 \u092E\u093F\u0932\u093E",
      in_use: "\u0915\u094B\u0908 \u0926\u0942\u0938\u0930\u093E \u0910\u092A \u092E\u093E\u0907\u0915 \u0915\u093E \u0907\u0938\u094D\u0924\u0947\u092E\u093E\u0932 \u0915\u0930 \u0930\u0939\u093E \u0939\u0948"
    },
    voiceOpenNewTabButton: "\u0928\u090F \u091F\u0948\u092C \u092E\u0947\u0902 \u0916\u094B\u0932\u0947\u0902",
    voiceMicDeniedBody: "\u0906\u092A \u0915\u092D\u0940 \u092D\u0940 \u0932\u093F\u0916\u0915\u0930 \u092A\u0942\u091B\u0947\u0902 \u091F\u0948\u092C \u0907\u0938\u094D\u0924\u0947\u092E\u093E\u0932 \u0915\u0930 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964",
    voiceMicDeniedAction: "\u092A\u0942\u091B\u0947\u0902 \u091F\u0948\u092C \u0916\u094B\u0932\u0947\u0902",
    voiceListeningHint: "\u0939\u093F\u0902\u0926\u0940 \u092F\u093E \u0905\u0902\u0917\u094D\u0930\u0947\u091C\u093C\u0940 \u092E\u0947\u0902 \u092C\u094B\u0932\u0947\u0902",
    voiceBriefingHint: "\u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u0947 3 \u0938\u092C\u0938\u0947 \u091C\u093C\u0930\u0942\u0930\u0940 \u091C\u094B\u0916\u093F\u092E \u092C\u0924\u093E \u0930\u0939\u0947 \u0939\u0948\u0902",
    voiceMinimizedLabel: "\u0938\u093E\u0930\u0925\u0940 \u0935\u0949\u0907\u0938",
    voiceErrorGeneric: "\u0935\u0949\u0907\u0938 \u0905\u092D\u0940 \u0909\u092A\u0932\u092C\u094D\u0927 \u0928\u0939\u0940\u0902 \u0939\u0948",
    voiceLangShortEn: "EN",
    voiceLangShortHi: "\u0939\u093F",
    voiceSpeakerYou: "\u0906\u092A",
    voiceSpeakerSaarthi: "\u0938\u093E\u0930\u0925\u0940",
    voicePrivacyChip: "\u0915\u0947\u0935\u0932 \u0906\u092A\u0915\u0947 \u092A\u0930\u093F\u0935\u093E\u0930 \u0915\u093E \u0921\u0947\u091F\u093E",
    voiceConnectTimeout: "\u0915\u0928\u0947\u0915\u094D\u091F \u0928\u0939\u0940\u0902 \u0939\u094B \u0938\u0915\u093E\u0964 \u092B\u093F\u0930 \u0938\u0947 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u0947\u0902",
    voiceQuotaLimitError: "Gemini \u0935\u0949\u0907\u0938 \u0938\u0940\u092E\u093E \u092A\u0942\u0930\u0940 \u0939\u094B \u0917\u0908, \u090F\u0915 \u092E\u093F\u0928\u091F \u092E\u0947\u0902 \u092B\u093F\u0930 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u0947\u0902",
    voiceTryAgainButton: "\u092B\u093F\u0930 \u0938\u0947 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u0947\u0902",
    voiceInterruptedTag: "(\u092C\u0940\u091A \u092E\u0947\u0902 \u0930\u0941\u0915\u093E)",
    today: "\u0906\u091C",
    tomorrow: "\u0915\u0932",
    yesterday: "\u092C\u0940\u0924\u093E \u0915\u0932",
    inDays: (n) => `${n} \u0926\u093F\u0928 \u092E\u0947\u0902`,
    daysAgo: (n) => `${n} \u0926\u093F\u0928 \u092A\u0939\u0932\u0947`,
    initialEntries: {
      hdfcShort: "\u0939\u094B\u092E \u0932\u094B\u0928",
      hdfcName: "HDFC \u0939\u094B\u092E \u0932\u094B\u0928 EMI",
      hdfcExpEn: "Auto-debit home loan EMI scheduled in 3 days.",
      hdfcExpHi: "\u0939\u094B\u092E \u0932\u094B\u0928 \u0908\u090F\u092E\u0906\u0908 3 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0911\u091F\u094B-\u0921\u0947\u092C\u093F\u091F \u0939\u094B\u0917\u0940\u0964",
      salaryShort: "\u0938\u0948\u0932\u0930\u0940",
      salaryName: "\u092E\u093E\u0938\u093F\u0915 \u0938\u0948\u0932\u0930\u0940 \u0915\u094D\u0930\u0947\u0921\u093F\u091F",
      salaryExpEn: "Expected monthly salary credit arriving in 6 days.",
      salaryExpHi: "\u092E\u093E\u0938\u093F\u0915 \u0935\u0947\u0924\u0928 6 \u0926\u093F\u0928\u094B\u0902 \u092E\u0947\u0902 \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u0906\u090F\u0917\u093E\u0964",
      bajajShort: "\u092C\u091C\u093E\u091C EMI",
      bajajName: "Bajaj Finserv EMI",
      bajajExpEn: "EMI was missed because the balance was too low.",
      bajajExpHi: "\u0915\u092E \u092C\u0948\u0932\u0947\u0902\u0938 \u0915\u0947 \u0915\u093E\u0930\u0923 \u0908\u090F\u092E\u0906\u0908 \u091B\u0942\u091F \u0917\u0908\u0964",
      rohanLoanShort: "\u090F\u091C\u0941\u0915\u0947\u0936\u0928 \u0932\u094B\u0928",
      rohanLoanName: "SBI \u090F\u091C\u0941\u0915\u0947\u0936\u0928 \u0932\u094B\u0928 EMI",
      rohanLoanExpEn: "Rohan education loan EMI debits Rajesh SBI in 4 days.",
      rohanLoanExpHi: "\u0930\u094B\u0939\u0928 \u0915\u093E \u0936\u093F\u0915\u094D\u0937\u093E \u0932\u094B\u0928 EMI 4 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0930\u093E\u091C\u0947\u0936 \u0915\u0947 SBI \u0938\u0947 \u0915\u091F\u0947\u0917\u093E\u0964",
      papaLicShort: "LIC \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E",
      papaLicName: "LIC \u091C\u0940\u0935\u0928 \u0906\u0928\u0902\u0926 \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E",
      papaLicExpEn: "LIC renewal premium is within its 30-day grace window.",
      papaLicExpHi: "LIC \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E 30 \u0926\u093F\u0928 \u0915\u0940 \u0917\u094D\u0930\u0947\u0938 \u0905\u0935\u0927\u093F \u0915\u0947 \u092D\u0940\u0924\u0930 \u092C\u0915\u093E\u092F\u093E \u0939\u0948\u0964",
      papaPensionShort: "\u092A\u0947\u0902\u0936\u0928",
      papaPensionName: "\u092E\u093E\u0938\u093F\u0915 \u092A\u0947\u0902\u0936\u0928 \u0915\u094D\u0930\u0947\u0921\u093F\u091F",
      papaPensionExpEn: "Monthly pension credits Rajesh SBI account on the 1st.",
      papaPensionExpHi: "\u0930\u093E\u091C\u0947\u0936 \u0915\u0940 \u092E\u093E\u0938\u093F\u0915 \u092A\u0947\u0902\u0936\u0928 1 \u0924\u093E\u0930\u0940\u0916 \u0915\u094B SBI \u0916\u093E\u0924\u0947 \u092E\u0947\u0902 \u0906\u090F\u0917\u0940\u0964",
      papaSipShort: "SIP",
      papaSipName: "SBI \u092E\u094D\u092F\u0942\u091A\u0941\u0905\u0932 \u092B\u0902\u0921 SIP",
      papaSipExpEn: "Monthly \u20B95,000 SIP invested from Rajesh SBI account.",
      papaSipExpHi: "\u0930\u093E\u091C\u0947\u0936 \u0915\u0947 SBI \u0916\u093E\u0924\u0947 \u0938\u0947 \u0939\u0930 \u092E\u0939\u0940\u0928\u0947 \u20B95,000 \u0915\u0940 SIP \u0928\u093F\u0935\u0947\u0936 \u0939\u094B\u0924\u0940 \u0939\u0948\u0964",
      priyaPpfShort: "\u0938\u0941\u0915\u0928\u094D\u092F\u093E \u0938\u092E\u0943\u0926\u094D\u0927\u093F PPF",
      priyaPpfName: "\u0938\u0941\u0915\u0928\u094D\u092F\u093E \u0938\u092E\u0943\u0926\u094D\u0927\u093F PPF",
      priyaPpfExpEn: "Yearly \u20B912,500 Sukanya Samriddhi PPF from Priya Axis account.",
      priyaPpfExpHi: "\u092A\u094D\u0930\u093F\u092F\u093E \u0915\u0947 Axis \u0916\u093E\u0924\u0947 \u0938\u0947 \u0935\u093E\u0930\u094D\u0937\u093F\u0915 \u20B912,500 \u0938\u0941\u0915\u0928\u094D\u092F\u093E \u0938\u092E\u0943\u0926\u094D\u0927\u093F PPF\u0964",
      mummyFdShort: "ICICI FD",
      mummyFdName: "ICICI \u092B\u093F\u0915\u094D\u0938\u094D\u0921 \u0921\u093F\u092A\u0949\u091C\u093C\u093F\u091F",
      mummyFdExpEn: "Fixed deposit of \u20B92,00,000 at ICICI maturing in March.",
      mummyFdExpHi: "ICICI \u092C\u0948\u0902\u0915 \u092E\u0947\u0902 \u20B92,00,000 \u0915\u0940 FD \u092E\u093E\u0930\u094D\u091A \u092E\u0947\u0902 \u092E\u0948\u091A\u094D\u092F\u094B\u0930 \u0939\u094B\u0917\u0940\u0964"
    },
    formatRiskDetail: (detail) => {
      switch (detail.type) {
        case "bounced":
          return "\u091B\u0942\u091F \u0917\u0908";
        case "shortfall":
          return detail.days !== null ? `${detail.days} \u0926\u093F\u0928 \u0915\u0947 \u0932\u093F\u090F ${formatINR(detail.shortAmount)} \u0915\u092E` : `${formatINR(detail.shortAmount)} \u0915\u0940 \u0915\u092E\u0940`;
        case "manual_urgent":
          return detail.daysUntil <= 0 ? "\u0906\u091C \u092E\u0948\u0928\u094D\u092F\u0941\u0905\u0932 \u092D\u0941\u0917\u0924\u093E\u0928" : `${detail.daysUntil} \u0926\u093F\u0928 \u092E\u0947\u0902 \u092E\u0948\u0928\u094D\u092F\u0941\u0905\u0932 \u092D\u0941\u0917\u0924\u093E\u0928`;
        case "due_soon":
          return `${detail.daysUntil} \u0926\u093F\u0928 \u092E\u0947\u0902 \u0926\u0947\u092F`;
        case "grace":
          return `\u0917\u094D\u0930\u0947\u0938 \u0905\u0935\u0927\u093F ${detail.daysRemaining} \u0926\u093F\u0928 \u092E\u0947\u0902 \u0938\u092E\u093E\u092A\u094D\u0924`;
        case "expiring_soon":
          return `${detail.daysUntil} \u0926\u093F\u0928 \u092E\u0947\u0902 \u0938\u092E\u093E\u092A\u094D\u0924`;
        case "lapsed":
          return "\u0917\u094D\u0930\u0947\u0938 \u0905\u0935\u0927\u093F \u0938\u092E\u093E\u092A\u094D\u0924";
      }
    },
    formatActionLine: (item, status, riskDetail, transfer, fromAccountLabel, toAccountLabel, shortDayLabel, shortDateLabel, isTodayDeadline) => {
      const prov = shortenProvider(item.provider, 2);
      const amt = formatINR(item.amount);
      if (status === "paid") {
        return clampWords(`${prov} \u0915\u0940 \u0930\u0938\u0940\u0926 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0930\u0916\u0947\u0902`);
      }
      if (transfer && fromAccountLabel && toAccountLabel) {
        const timing = isTodayDeadline ? "\u0906\u091C" : `${shortDayLabel} \u0924\u0915`;
        return `${timing} ${fromAccountLabel} \u0938\u0947 ${toAccountLabel} \u092E\u0947\u0902 ${formatINR(
          transfer.amount
        )} \u092D\u0947\u091C\u0947\u0902`;
      }
      if (item.category === "Due") {
        if (riskDetail?.type === "bounced") {
          return clampWords(`\u0906\u091C ${prov} \u0915\u094B ${amt} \u092D\u0930\u0947\u0902`);
        }
        if (riskDetail?.type === "shortfall") {
          const target = toAccountLabel ?? prov;
          return clampWords(
            `${shortDayLabel} \u0924\u0915 ${target} \u092E\u0947\u0902 ${formatINR(riskDetail.shortAmount)} \u0921\u093E\u0932\u0947\u0902`
          );
        }
        if (riskDetail?.type === "manual_urgent") {
          return clampWords(`${shortDayLabel} \u0924\u0915 ${prov} \u0915\u094B ${amt} \u092D\u0930\u0947\u0902`);
        }
        if (status === "due_soon") {
          return clampWords(`${prov} \u0915\u0947 \u0932\u093F\u090F ${amt} \u0924\u0948\u092F\u093E\u0930 \u0930\u0916\u0947\u0902`);
        }
        return clampWords(`${shortDateLabel} \u0915\u094B ${prov} \u0921\u0947\u092C\u093F\u091F \u091C\u093E\u0902\u091A\u0947\u0902`);
      }
      if (item.category === "Insurance") {
        const prem = formatINR(item.premium ?? item.amount);
        if (riskDetail?.type === "grace") {
          return clampWords(`\u0917\u094D\u0930\u0947\u0938 \u0938\u0947 \u092A\u0939\u0932\u0947 ${prem} \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E \u092D\u0930\u0947\u0902`);
        }
        if (riskDetail?.type === "lapsed") {
          return clampWords(`\u092A\u0949\u0932\u093F\u0938\u0940 \u091A\u093E\u0932\u0942 \u0915\u0930\u0928\u0947 ${prov} \u0938\u0947 \u092C\u093E\u0924 \u0915\u0930\u0947\u0902`);
        }
        if (riskDetail?.type === "expiring_soon") {
          return clampWords(`${shortDateLabel} \u0924\u0915 ${prov} \u092A\u0949\u0932\u093F\u0938\u0940 \u0930\u093F\u0928\u094D\u092F\u0942 \u0915\u0930\u0947\u0902`);
        }
        return clampWords(`${prov} \u092A\u0949\u0932\u093F\u0938\u0940 ${shortDateLabel} \u0924\u0915 \u0938\u0915\u094D\u0930\u093F\u092F \u0939\u0948`);
      }
      if (item.category === "Income") {
        if (item.incomeStatus === "credited") {
          return clampWords(`${prov} \u0938\u0947 ${amt} \u0915\u094D\u0930\u0947\u0921\u093F\u091F \u091C\u093E\u0902\u091A\u0947\u0902`);
        }
        return clampWords(`${shortDateLabel} \u0915\u094B ${amt} \u0915\u094D\u0930\u0947\u0921\u093F\u091F \u091C\u093E\u0902\u091A\u0947\u0902`);
      }
      if (item.category === "Investment") {
        return clampWords(`\u0907\u0938 \u0924\u093F\u092E\u093E\u0939\u0940 ${prov} \u0928\u093F\u0935\u0947\u0936 \u0915\u0940 \u0938\u092E\u0940\u0915\u094D\u0937\u093E \u0915\u0930\u0947\u0902`);
      }
      if (item.category === "Liability") {
        return clampWords(`${prov} \u0932\u094B\u0928 \u092C\u0915\u093E\u092F\u093E \u0914\u0930 \u092C\u094D\u092F\u093E\u091C \u0926\u0930 \u091C\u093E\u0902\u091A\u0947\u0902`);
      }
      return clampWords(`${prov} \u0938\u0902\u092A\u0924\u094D\u0924\u093F \u0915\u093E \u0930\u093F\u0915\u0949\u0930\u094D\u0921 \u0905\u092A\u0921\u0947\u091F \u0930\u0916\u0947\u0902`);
    }
  }
};

// src/engine/moneyBrain.ts
var INITIAL_FAMILY_MEMBERS = [
  {
    id: "aarav",
    name: "Aarav",
    relationKey: "you",
    initials: "A",
    shortLabelEn: "Aarav",
    shortLabelHi: "\u0906\u0930\u0935"
  },
  {
    id: "priya",
    name: "Priya",
    relationKey: "spouse",
    initials: "P",
    shortLabelEn: "Priya",
    shortLabelHi: "\u092A\u094D\u0930\u093F\u092F\u093E"
  },
  {
    id: "rajesh",
    name: "Rajesh",
    relationKey: "papa",
    initials: "R",
    shortLabelEn: "Rajesh",
    shortLabelHi: "\u0930\u093E\u091C\u0947\u0936"
  },
  {
    id: "sunita",
    name: "Sunita",
    relationKey: "mummy",
    initials: "S",
    shortLabelEn: "Sunita",
    shortLabelHi: "\u0938\u0941\u0928\u0940\u0924\u093E"
  },
  {
    id: "rohan",
    name: "Rohan",
    relationKey: "son_student",
    initials: "Ro",
    shortLabelEn: "Rohan",
    shortLabelHi: "\u0930\u094B\u0939\u0928"
  }
];
var INITIAL_FAMILY_ACCOUNTS = [
  {
    id: "acc-aarav-hdfc",
    holderId: "aarav",
    bank: "HDFC",
    last4: "4821",
    balance: 18e3,
    nominees: [
      { name: "Priya", relation: "spouse", share: 50 },
      { name: "Rohan", relation: "son", share: 30 }
    ]
  },
  {
    id: "acc-rajesh-sbi",
    holderId: "rajesh",
    bank: "SBI",
    last4: "0917",
    balance: 9e3,
    nominees: [{ name: "Sunita", relation: "spouse", share: 100 }]
  },
  {
    id: "acc-sunita-icici",
    holderId: "sunita",
    bank: "ICICI",
    last4: "3310",
    balance: 18e3,
    nominees: []
  },
  {
    id: "acc-priya-axis",
    holderId: "priya",
    bank: "Axis",
    last4: "7702",
    balance: 26500,
    nominees: [
      { name: "Rohan", relation: "son", share: 60 },
      { name: "Aarav", relation: "spouse", share: 30 }
    ]
  }
];
function getTodayISO() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function addDaysISO(baseISO, deltaDays) {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}
function getNextFirstOfMonthISO(todayISO) {
  const [y, m, d] = todayISO.split("-").map(Number);
  if (d === 1) return todayISO;
  const nextMonth = new Date(Date.UTC(y, m, 1));
  return nextMonth.toISOString().slice(0, 10);
}
function getNextMarchISO(todayISO) {
  const [y, m, d] = todayISO.split("-").map(Number);
  const targetYear = m < 3 || m === 3 && d <= 15 ? y : y + 1;
  return `${targetYear}-03-15`;
}
function diffDaysISO(fromISO, toISO) {
  const a = fromISO.split("-").map(Number);
  const b = toISO.split("-").map(Number);
  if (a.length !== 3 || b.length !== 3 || a.some(Number.isNaN) || b.some(Number.isNaN)) {
    return 0;
  }
  const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
  const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((utcB - utcA) / 864e5);
}
function createInitialHouseholdItems(todayISO = getTodayISO()) {
  const sEn = STRINGS.en.initialEntries;
  const sHi = STRINGS.hi.initialEntries;
  const hdfcDate = addDaysISO(todayISO, 3);
  const salaryDate = addDaysISO(todayISO, 6);
  const bajajDate = addDaysISO(todayISO, -1);
  const rohanLoanDate = addDaysISO(todayISO, 4);
  const papaLicDate = addDaysISO(todayISO, -10);
  const pensionDate = getNextFirstOfMonthISO(todayISO);
  const papaSipDate = addDaysISO(todayISO, 10);
  const priyaPpfDate = addDaysISO(todayISO, 18);
  const mummyFdDate = getNextMarchISO(todayISO);
  return [
    {
      id: "initial-bajaj-emi",
      category: "Due",
      name: sEn.bajajName,
      shortTitleEn: sEn.bajajShort,
      shortTitleHi: sHi.bajajShort,
      provider: "Bajaj Finserv",
      amount: 3499,
      date: bajajDate,
      frequency: "monthly",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: "acc-aarav-hdfc",
      confidence: 0.98,
      sourceQuotes: { amount: "Rs 3,499", date: bajajDate },
      explanationEn: sEn.bajajExpEn,
      explanationHi: sEn.bajajExpHi,
      autoDebit: true,
      failed: true,
      isPaid: false
    },
    {
      id: "initial-hdfc-emi",
      category: "Due",
      name: sEn.hdfcName,
      shortTitleEn: sEn.hdfcShort,
      shortTitleHi: sHi.hdfcShort,
      provider: "HDFC Bank",
      amount: 42350,
      date: hdfcDate,
      frequency: "monthly",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: "acc-aarav-hdfc",
      confidence: 0.99,
      sourceQuotes: { amount: "Rs 42,350", date: hdfcDate },
      explanationEn: sEn.hdfcExpEn,
      explanationHi: sEn.hdfcExpHi,
      autoDebit: true,
      failed: false,
      isPaid: false
    },
    {
      id: "initial-rohan-loan",
      category: "Due",
      name: sEn.rohanLoanName,
      shortTitleEn: sEn.rohanLoanShort,
      shortTitleHi: sHi.rohanLoanShort,
      provider: "SBI Education Loan",
      amount: 6800,
      date: rohanLoanDate,
      frequency: "monthly",
      owner: "Child",
      ownerMemberId: "rohan",
      accountId: "acc-rajesh-sbi",
      confidence: 0.97,
      sourceQuotes: { amount: "Rs 6,800", date: rohanLoanDate },
      explanationEn: sEn.rohanLoanExpEn,
      explanationHi: sEn.rohanLoanExpHi,
      autoDebit: true,
      failed: false,
      isPaid: false
    },
    {
      id: "initial-papa-lic",
      category: "Insurance",
      name: sEn.papaLicName,
      shortTitleEn: sEn.papaLicShort,
      shortTitleHi: sHi.papaLicShort,
      provider: "LIC of India",
      amount: 18240,
      premium: 18240,
      cover: 1e6,
      date: papaLicDate,
      expiry: papaLicDate,
      frequency: "yearly",
      owner: "Father",
      ownerMemberId: "rajesh",
      accountId: "acc-rajesh-sbi",
      confidence: 0.97,
      sourceQuotes: { amount: "Rs 18,240", date: papaLicDate },
      explanationEn: sEn.papaLicExpEn,
      explanationHi: sEn.papaLicExpHi,
      isPaid: false
    },
    {
      id: "initial-salary",
      category: "Income",
      name: sEn.salaryName,
      shortTitleEn: sEn.salaryShort,
      shortTitleHi: sHi.salaryShort,
      provider: "Employer Payroll",
      amount: 112e3,
      date: salaryDate,
      frequency: "monthly",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: "acc-aarav-hdfc",
      confidence: 0.99,
      sourceQuotes: { amount: "Rs 1,12,000", date: salaryDate },
      explanationEn: sEn.salaryExpEn,
      explanationHi: sEn.salaryExpHi,
      incomeStatus: "expected"
    },
    {
      id: "initial-papa-pension",
      category: "Income",
      name: sEn.papaPensionName,
      shortTitleEn: sEn.papaPensionShort,
      shortTitleHi: sHi.papaPensionShort,
      provider: "SBI Pension",
      amount: 38500,
      date: pensionDate,
      frequency: "monthly",
      owner: "Father",
      ownerMemberId: "rajesh",
      accountId: "acc-rajesh-sbi",
      confidence: 0.98,
      sourceQuotes: { amount: "Rs 38,500", date: pensionDate },
      explanationEn: sEn.papaPensionExpEn,
      explanationHi: sEn.papaPensionExpHi,
      incomeStatus: "expected"
    },
    {
      id: "initial-papa-sip",
      category: "Investment",
      name: sEn.papaSipName,
      shortTitleEn: sEn.papaSipShort,
      shortTitleHi: sHi.papaSipShort,
      provider: "SBI Mutual Fund",
      amount: 5e3,
      currentValue: 185e3,
      date: papaSipDate,
      frequency: "monthly",
      owner: "Father",
      ownerMemberId: "rajesh",
      accountId: "acc-rajesh-sbi",
      confidence: 0.98,
      sourceQuotes: { amount: "Rs 5,000", date: papaSipDate },
      explanationEn: sEn.papaSipExpEn,
      explanationHi: sEn.papaSipExpHi,
      autoDebit: true
    },
    {
      id: "initial-priya-ppf",
      category: "Investment",
      name: sEn.priyaPpfName,
      shortTitleEn: sEn.priyaPpfShort,
      shortTitleHi: sHi.priyaPpfShort,
      provider: "Sukanya Samriddhi PPF",
      amount: 12500,
      currentValue: 162500,
      date: priyaPpfDate,
      frequency: "yearly",
      owner: "Spouse",
      ownerMemberId: "priya",
      accountId: "acc-priya-axis",
      confidence: 0.98,
      sourceQuotes: { amount: "Rs 12,500", date: priyaPpfDate },
      explanationEn: sEn.priyaPpfExpEn,
      explanationHi: sEn.priyaPpfExpHi
    },
    {
      id: "initial-mummy-fd",
      category: "Asset",
      name: sEn.mummyFdName,
      shortTitleEn: sEn.mummyFdShort,
      shortTitleHi: sHi.mummyFdShort,
      provider: "ICICI Bank",
      amount: 2e5,
      date: mummyFdDate,
      frequency: "once",
      owner: "Mother",
      ownerMemberId: "sunita",
      accountId: "acc-sunita-icici",
      confidence: 0.99,
      sourceQuotes: { amount: "Rs 2,00,000", date: mummyFdDate },
      explanationEn: sEn.mummyFdExpEn,
      explanationHi: sEn.mummyFdExpHi
    },
    {
      id: "initial-aarav-card",
      category: "Liability",
      name: "Aarav's ICICI credit card",
      shortTitleEn: "Aarav's credit card",
      shortTitleHi: "\u0906\u0930\u0935 \u0915\u093E \u0915\u094D\u0930\u0947\u0921\u093F\u091F \u0915\u093E\u0930\u094D\u0921",
      provider: "ICICI Bank Card",
      amount: 23918,
      outstanding: 23918,
      interestRate: 45,
      date: addDaysISO(todayISO, 12),
      frequency: "monthly",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: "acc-aarav-hdfc",
      confidence: 0.97,
      sourceQuotes: { amount: "Rs 23,918", date: addDaysISO(todayISO, 12) },
      explanationEn: "Card statement balance. Pay in full by the due date to avoid 3.75% monthly interest.",
      explanationHi: "\u0915\u093E\u0930\u094D\u0921 \u092C\u093F\u0932\u0964 3.75% \u092E\u093E\u0938\u093F\u0915 \u092C\u094D\u092F\u093E\u091C \u0938\u0947 \u092C\u091A\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0928\u093F\u092F\u0924 \u0924\u093E\u0930\u0940\u0916 \u0924\u0915 \u092A\u0942\u0930\u093E \u091A\u0941\u0915\u093E\u090F\u0902\u0964",
      source: "gmail"
    },
    {
      id: "initial-mummy-gold-loan",
      category: "Liability",
      name: "Sunita's gold loan",
      shortTitleEn: "Sunita's gold loan",
      shortTitleHi: "\u0938\u0941\u0928\u0940\u0924\u093E \u0915\u093E \u0917\u094B\u0932\u094D\u0921 \u0932\u094B\u0928",
      provider: "Muthoot Finance",
      amount: 8e4,
      outstanding: 8e4,
      interestRate: 9.5,
      date: addDaysISO(todayISO, 60),
      frequency: "once",
      owner: "Mother",
      ownerMemberId: "sunita",
      accountId: "acc-sunita-icici",
      confidence: 0.95,
      sourceQuotes: { amount: "Rs 80,000", date: addDaysISO(todayISO, 60) },
      explanationEn: "Gold loan at 9.5% a year. Repay or renew before the term ends.",
      explanationHi: "9.5% \u0938\u093E\u0932\u093E\u0928\u093E \u092A\u0930 \u0917\u094B\u0932\u094D\u0921 \u0932\u094B\u0928\u0964 \u0905\u0935\u0927\u093F \u0916\u0924\u094D\u092E \u0939\u094B\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u091A\u0941\u0915\u093E\u090F\u0902 \u092F\u093E \u0930\u093F\u0928\u094D\u092F\u0942 \u0915\u0930\u0947\u0902\u0964"
    },
    {
      id: "initial-priya-term",
      category: "Insurance",
      name: "Priya's term insurance",
      shortTitleEn: "Priya's term cover",
      shortTitleHi: "\u092A\u094D\u0930\u093F\u092F\u093E \u0915\u093E \u091F\u0930\u094D\u092E \u092C\u0940\u092E\u093E",
      provider: "Tata AIA",
      amount: 21800,
      premium: 21800,
      cover: 1e7,
      date: addDaysISO(todayISO, 40),
      expiry: addDaysISO(todayISO, 40),
      frequency: "yearly",
      owner: "Spouse",
      ownerMemberId: "priya",
      accountId: "acc-priya-axis",
      confidence: 0.97,
      sourceQuotes: { amount: "Rs 21,800", date: addDaysISO(todayISO, 40) },
      explanationEn: "\u20B91 crore term cover. Premium renews in about 40 days.",
      explanationHi: "\u20B91 \u0915\u0930\u094B\u0921\u093C \u091F\u0930\u094D\u092E \u0915\u0935\u0930\u0964 \u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E \u0932\u0917\u092D\u0917 40 \u0926\u093F\u0928 \u092E\u0947\u0902 \u0930\u093F\u0928\u094D\u092F\u0942\u0964",
      source: "gmail"
    },
    {
      id: "initial-mummy-health",
      category: "Insurance",
      name: "Sunita's health insurance",
      shortTitleEn: "Sunita's health cover",
      shortTitleHi: "\u0938\u0941\u0928\u0940\u0924\u093E \u0915\u093E \u0939\u0947\u0932\u094D\u0925 \u092C\u0940\u092E\u093E",
      provider: "Star Health",
      amount: 41560,
      premium: 41560,
      cover: 15e5,
      date: addDaysISO(todayISO, 45),
      expiry: addDaysISO(todayISO, 45),
      frequency: "yearly",
      owner: "Mother",
      ownerMemberId: "sunita",
      accountId: "acc-sunita-icici",
      confidence: 0.96,
      sourceQuotes: { amount: "Rs 41,560", date: addDaysISO(todayISO, 45) },
      explanationEn: "Senior citizen health cover of \u20B915 lakh. Renew before expiry to keep waiting periods.",
      explanationHi: "\u20B915 \u0932\u093E\u0916 \u0915\u093E \u0935\u0930\u093F\u0937\u094D\u0920 \u0928\u093E\u0917\u0930\u093F\u0915 \u0939\u0947\u0932\u094D\u0925 \u0915\u0935\u0930\u0964 \u0935\u0947\u091F\u093F\u0902\u0917 \u092A\u0940\u0930\u093F\u092F\u0921 \u092C\u091A\u093E\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0938\u092E\u092F \u092A\u0930 \u0930\u093F\u0928\u094D\u092F\u0942 \u0915\u0930\u0947\u0902\u0964",
      source: "gmail"
    },
    {
      id: "initial-aarav-epf",
      category: "Asset",
      name: "Aarav's EPF",
      shortTitleEn: "Aarav's EPF",
      shortTitleHi: "\u0906\u0930\u0935 \u0915\u093E EPF",
      provider: "EPFO",
      amount: 64e4,
      date: addDaysISO(todayISO, 365),
      frequency: "once",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: null,
      confidence: 0.98,
      sourceQuotes: { amount: "Rs 6,40,000", date: addDaysISO(todayISO, 365) },
      explanationEn: "Provident fund balance from the latest EPF passbook.",
      explanationHi: "\u0928\u0935\u0940\u0928\u0924\u092E EPF \u092A\u093E\u0938\u092C\u0941\u0915 \u0938\u0947 \u092D\u0935\u093F\u0937\u094D\u092F \u0928\u093F\u0927\u093F \u092C\u0948\u0932\u0947\u0902\u0938\u0964"
    },
    {
      id: "initial-aarav-wallets",
      category: "Asset",
      name: "Aarav's app wallets",
      shortTitleEn: "Aarav's app wallets",
      shortTitleHi: "\u0906\u0930\u0935 \u0915\u0947 \u0910\u092A \u0935\u0949\u0932\u0947\u091F",
      provider: "Wallets and app balances",
      amount: 2150,
      date: addDaysISO(todayISO, 365),
      frequency: "once",
      owner: "Self",
      ownerMemberId: "aarav",
      accountId: null,
      confidence: 0.9,
      sourceQuotes: { amount: "Rs 2,150", date: addDaysISO(todayISO, 365) },
      explanationEn: "Money left in a cab app wallet, unused for 7 months. Ask for a refund.",
      explanationHi: "\u0915\u0948\u092C \u0910\u092A \u0935\u0949\u0932\u0947\u091F \u092E\u0947\u0902 \u092A\u0921\u093C\u093E \u092A\u0948\u0938\u093E, 7 \u092E\u0939\u0940\u0928\u0947 \u0938\u0947 \u0907\u0938\u094D\u0924\u0947\u092E\u093E\u0932 \u0928\u0939\u0940\u0902\u0964 \u0930\u093F\u092B\u0902\u0921 \u092E\u093E\u0902\u0917\u0947\u0902\u0964"
    }
  ];
}
function isActiveGraceInsurance(item, todayISO) {
  if (item.category !== "Insurance" || item.isPaid) return false;
  const daysPastDue = diffDaysISO(item.date, todayISO);
  const expiryDate = item.expiry || item.date;
  const daysPastExpiry = diffDaysISO(expiryDate, todayISO);
  return daysPastDue > 0 && daysPastDue <= 30 || daysPastExpiry > 0 && daysPastExpiry <= 30;
}
function simulateFamilyCashflow(items, accounts, todayISO) {
  const accountSummaries = {};
  const itemShortfalls = /* @__PURE__ */ new Map();
  const transfers = /* @__PURE__ */ new Map();
  const eventsByAccount = /* @__PURE__ */ new Map();
  for (const acc of accounts) {
    eventsByAccount.set(acc.id, []);
  }
  for (const item of items) {
    if (!item.accountId || !eventsByAccount.has(item.accountId)) continue;
    const list = eventsByAccount.get(item.accountId);
    if (item.category === "Income") {
      const delta = diffDaysISO(todayISO, item.date);
      if (delta >= 0 && delta <= 45 && item.incomeStatus !== "credited") {
        list.push({
          date: item.date,
          kind: "inflow",
          amount: item.amount,
          itemId: item.id
        });
      }
    } else if (item.category === "Due" && !item.isPaid && !item.failed) {
      const delta = diffDaysISO(todayISO, item.date);
      if (delta >= 0 && delta <= 45) {
        list.push({
          date: item.date,
          kind: "outflow",
          amount: item.amount,
          itemId: item.id
        });
      }
    } else if (item.category === "Insurance" && !item.isPaid) {
      const prem = item.premium ?? item.amount;
      if (isActiveGraceInsurance(item, todayISO)) {
        list.push({
          date: todayISO,
          kind: "outflow",
          amount: prem,
          itemId: item.id
        });
      } else {
        const targetDate = item.expiry || item.date;
        const delta = diffDaysISO(todayISO, targetDate);
        if (delta >= 0 && delta <= 45) {
          list.push({
            date: targetDate,
            kind: "outflow",
            amount: prem,
            itemId: item.id
          });
        }
      }
    }
  }
  const accountMinSurplus = /* @__PURE__ */ new Map();
  for (const acc of accounts) {
    const events = (eventsByAccount.get(acc.id) ?? []).sort((a, b) => {
      const dCmp = a.date.localeCompare(b.date);
      if (dCmp !== 0) return dCmp;
      return a.kind === b.kind ? 0 : a.kind === "inflow" ? -1 : 1;
    });
    const startBal = Math.max(0, acc.balance);
    let running = startBal;
    let lowest30 = startBal;
    let lowestDate30 = todayISO;
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const deltaFromToday = diffDaysISO(todayISO, ev.date);
      if (ev.kind === "inflow") {
        running += ev.amount;
      } else {
        const beforeBalance = running;
        running -= ev.amount;
        if (running < 0 && deltaFromToday <= 30) {
          const neededNow = beforeBalance >= 0 ? Math.round(ev.amount - beforeBalance) : Math.round(ev.amount);
          let sim = running;
          let coverDays = null;
          for (let j = i + 1; j < events.length; j += 1) {
            if (events[j].kind === "inflow") {
              sim += events[j].amount;
              if (sim >= 0) {
                coverDays = Math.max(1, diffDaysISO(ev.date, events[j].date));
                break;
              }
            }
          }
          itemShortfalls.set(ev.itemId, {
            itemId: ev.itemId,
            accountId: acc.id,
            effectiveDate: ev.date,
            shortAmount: neededNow,
            days: coverDays
          });
        }
      }
      if (deltaFromToday <= 30 && running < lowest30) {
        lowest30 = running;
        lowestDate30 = ev.date;
      }
    }
    let next7dDues = 0;
    for (const ev of events) {
      if (ev.kind !== "outflow") continue;
      const d = diffDaysISO(todayISO, ev.date);
      if (d >= 0 && d <= 7) {
        next7dDues += ev.amount;
      }
    }
    for (const item of items) {
      if (item.accountId === acc.id && item.category === "Due" && !item.isPaid && item.failed) {
        next7dDues += item.amount;
      }
    }
    const roundedLowest = Math.round(lowest30);
    accountSummaries[acc.id] = {
      accountId: acc.id,
      startingBalance: startBal,
      lowestBalance30d: roundedLowest,
      lowestBalanceDate30d: lowestDate30,
      shortfallAmount: roundedLowest < 0 ? Math.abs(roundedLowest) : 0,
      next7dDues: Math.round(next7dDues)
    };
    accountMinSurplus.set(acc.id, Math.max(0, roundedLowest));
  }
  const remainingDonorSurplus = new Map(accountMinSurplus);
  const sortedShortfalls = Array.from(itemShortfalls.values()).sort((a, b) => {
    const dCmp = a.effectiveDate.localeCompare(b.effectiveDate);
    if (dCmp !== 0) return dCmp;
    return b.shortAmount - a.shortAmount;
  });
  for (const sf of sortedShortfalls) {
    let bestDonorId = null;
    let bestDonorAmount = Number.POSITIVE_INFINITY;
    for (const acc of accounts) {
      if (acc.id === sf.accountId) continue;
      const avail = remainingDonorSurplus.get(acc.id) ?? 0;
      if (avail >= sf.shortAmount && avail < bestDonorAmount) {
        bestDonorId = acc.id;
        bestDonorAmount = avail;
      }
    }
    if (!bestDonorId) {
      bestDonorAmount = 0;
      for (const acc of accounts) {
        if (acc.id === sf.accountId) continue;
        const avail = remainingDonorSurplus.get(acc.id) ?? 0;
        if (avail > bestDonorAmount) {
          bestDonorId = acc.id;
          bestDonorAmount = avail;
        }
      }
    }
    if (bestDonorId && bestDonorAmount > 0) {
      const moveAmount = Math.min(sf.shortAmount, Math.round(bestDonorAmount));
      remainingDonorSurplus.set(bestDonorId, bestDonorAmount - moveAmount);
      transfers.set(sf.itemId, {
        fromAccountId: bestDonorId,
        toAccountId: sf.accountId,
        amount: moveAmount,
        byDate: sf.effectiveDate
      });
    }
  }
  const totalStart = accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const dailyAgg = /* @__PURE__ */ new Map();
  for (const list of eventsByAccount.values()) {
    for (const ev of list) {
      const delta = diffDaysISO(todayISO, ev.date);
      if (delta < 0 || delta > 30) continue;
      const bucket = dailyAgg.get(ev.date) ?? { inflow: 0, outflow: 0 };
      if (ev.kind === "inflow") bucket.inflow += ev.amount;
      else bucket.outflow += ev.amount;
      dailyAgg.set(ev.date, bucket);
    }
  }
  let aggRunning = totalStart;
  let aggregateLowestBalance = totalStart;
  let aggregateLowestDate = todayISO;
  for (const dt of Array.from(dailyAgg.keys()).sort((a, b) => a.localeCompare(b))) {
    const bucket = dailyAgg.get(dt);
    aggRunning += bucket.inflow;
    aggRunning -= bucket.outflow;
    if (aggRunning < aggregateLowestBalance) {
      aggregateLowestBalance = aggRunning;
      aggregateLowestDate = dt;
    }
  }
  let worstAccountId = null;
  let worstAccountBalance = Infinity;
  let worstAccountDate = todayISO;
  let worstAccountNext7dDues = 0;
  let allAccountsNonNegative30d = true;
  for (const acc of accounts) {
    const summary = accountSummaries[acc.id];
    if (!summary) continue;
    if (summary.lowestBalance30d < 0) {
      allAccountsNonNegative30d = false;
    }
    if (summary.lowestBalance30d < worstAccountBalance || summary.lowestBalance30d === worstAccountBalance && summary.lowestBalanceDate30d < worstAccountDate) {
      worstAccountBalance = summary.lowestBalance30d;
      worstAccountId = acc.id;
      worstAccountDate = summary.lowestBalanceDate30d;
      worstAccountNext7dDues = summary.next7dDues;
    }
  }
  if (worstAccountBalance === Infinity) {
    worstAccountBalance = 0;
    worstAccountDate = todayISO;
    worstAccountNext7dDues = 0;
  }
  const allTransfers = Array.from(transfers.values());
  const dailyTimeline = [];
  const runningPreRescue = /* @__PURE__ */ new Map();
  const runningPostRescue = /* @__PURE__ */ new Map();
  const rescuedAccountsEver = /* @__PURE__ */ new Set();
  for (const acc of accounts) {
    const startBal = Math.max(0, acc.balance);
    runningPreRescue.set(acc.id, startBal);
    runningPostRescue.set(acc.id, startBal);
  }
  for (let dayOffset = 0; dayOffset <= 30; dayOffset += 1) {
    const dateISO = addDaysISO(todayISO, dayOffset);
    const firingItemIds = [];
    const rescuesOnDay = allTransfers.filter((tr) => tr.byDate === dateISO);
    for (const item of items) {
      if (item.isPaid) continue;
      if (item.category === "Due" && item.failed && dayOffset === 0) {
        firingItemIds.push(item.id);
      } else if ((item.category === "Investment" || item.category === "Asset") && item.date === dateISO) {
        firingItemIds.push(item.id);
      }
    }
    for (const acc of accounts) {
      const list = eventsByAccount.get(acc.id) ?? [];
      let delta = 0;
      for (const ev of list) {
        if (ev.date !== dateISO) continue;
        if (!firingItemIds.includes(ev.itemId)) {
          firingItemIds.push(ev.itemId);
        }
        delta += ev.kind === "inflow" ? ev.amount : -ev.amount;
      }
      runningPreRescue.set(acc.id, (runningPreRescue.get(acc.id) ?? 0) + delta);
      runningPostRescue.set(acc.id, (runningPostRescue.get(acc.id) ?? 0) + delta);
    }
    for (const tr of rescuesOnDay) {
      runningPostRescue.set(
        tr.fromAccountId,
        (runningPostRescue.get(tr.fromAccountId) ?? 0) - tr.amount
      );
      runningPostRescue.set(
        tr.toAccountId,
        (runningPostRescue.get(tr.toAccountId) ?? 0) + tr.amount
      );
      rescuedAccountsEver.add(tr.toAccountId);
    }
    const dayAccounts = {};
    const shortAccountIds = [];
    for (const acc of accounts) {
      const preBal = Math.round(runningPreRescue.get(acc.id) ?? 0);
      const postBal = Math.round(runningPostRescue.get(acc.id) ?? 0);
      const list = eventsByAccount.get(acc.id) ?? [];
      let remaining30dOutflows = 0;
      for (const ev of list) {
        if (ev.kind !== "outflow") continue;
        const evDay = diffDaysISO(todayISO, ev.date);
        if (evDay >= dayOffset && evDay <= 30) {
          remaining30dOutflows += ev.amount;
        }
      }
      const calcRatio = (bal) => {
        if (bal < 0) return 0;
        if (remaining30dOutflows <= 0) return 1;
        return Math.max(0, Math.min(1, bal / remaining30dOutflows));
      };
      const isShort = preBal < 0;
      const isRescued = rescuedAccountsEver.has(acc.id) && postBal >= 0;
      if (isShort) shortAccountIds.push(acc.id);
      dayAccounts[acc.id] = {
        accountId: acc.id,
        balance: preBal,
        postRescueBalance: postBal,
        remaining30dOutflows: Math.round(remaining30dOutflows),
        coverageRatio: Math.round(calcRatio(preBal) * 1e3) / 1e3,
        postRescueCoverageRatio: Math.round(calcRatio(postBal) * 1e3) / 1e3,
        isShort,
        isRescued
      };
    }
    dailyTimeline.push({
      dayOffset,
      dateISO,
      accounts: dayAccounts,
      firingItemIds,
      rescuesOnDay,
      shortAccountIds
    });
  }
  const upcomingRescueSnap = dailyTimeline.find(
    (d) => d.dayOffset > 0 && d.rescuesOnDay.length > 0
  );
  const anyRescueSnap = dailyTimeline.find((d) => d.rescuesOnDay.length > 0);
  const anyShortSnap = dailyTimeline.find((d) => d.dayOffset > 0 && d.shortAccountIds.length > 0) ?? dailyTimeline.find((d) => d.shortAccountIds.length > 0);
  const headlineRescueDay = upcomingRescueSnap?.dayOffset ?? anyRescueSnap?.dayOffset ?? anyShortSnap?.dayOffset ?? null;
  return {
    accountSummaries,
    itemShortfalls,
    transfers,
    aggregateLowestBalance: Math.round(aggregateLowestBalance),
    aggregateLowestDate,
    worstAccountId,
    worstAccountBalance: Math.round(worstAccountBalance),
    worstAccountDate,
    worstAccountNext7dDues: Math.round(worstAccountNext7dDues),
    allAccountsNonNegative30d,
    dailyTimeline,
    headlineRescueDay
  };
}
function buildCardDisplayTitle(item, members, accounts, lang) {
  const s = STRINGS[lang];
  const ownerMember = members.find((m) => m.id === item.ownerMemberId);
  const ownerShort = ownerMember ? lang === "hi" ? ownerMember.shortLabelHi : ownerMember.shortLabelEn : s.owners[item.owner];
  const baseShort = lang === "hi" ? item.shortTitleHi || item.name : item.shortTitleEn || item.name;
  const cleanBase = baseShort.replace(/(?:••|XXXX)\d{4}/gi, "").trim();
  const itemPhrase = cleanBase.toLowerCase().startsWith(ownerShort.toLowerCase()) ? cleanBase : s.possessiveTitle(ownerShort, cleanBase);
  const account = item.accountId ? accounts.find((a) => a.id === item.accountId) : void 0;
  if (!account) {
    return itemPhrase;
  }
  const accLabel = getAccountLabel(account, members, lang);
  if (item.category === "Income") {
    return s.cardToAccount(itemPhrase, accLabel);
  }
  return s.cardFromAccount(itemPhrase, accLabel);
}
function evaluateSingleItem(item, shortfall, transfer, members, accounts, lang, todayISO) {
  const daysFromToday = diffDaysISO(todayISO, item.date);
  let status = "on_track";
  let riskDetail = null;
  if (item.isPaid && (item.category === "Due" || item.category === "Insurance")) {
    status = "paid";
    riskDetail = null;
  } else if (item.category === "Due") {
    if (item.failed) {
      status = "at_risk";
      riskDetail = { type: "bounced" };
    } else if (shortfall) {
      status = "at_risk";
      riskDetail = {
        type: "shortfall",
        shortAmount: shortfall.shortAmount,
        days: shortfall.days
      };
    } else if (daysFromToday <= 7 && !item.autoDebit) {
      status = "at_risk";
      riskDetail = { type: "manual_urgent", daysUntil: daysFromToday };
    } else if (daysFromToday <= 15) {
      status = "due_soon";
      riskDetail = { type: "due_soon", daysUntil: Math.max(0, daysFromToday) };
    } else {
      status = "on_track";
    }
  } else if (item.category === "Insurance") {
    const expiryDate = item.expiry || item.date;
    const daysToDue = diffDaysISO(todayISO, item.date);
    const daysToExpiry = diffDaysISO(todayISO, expiryDate);
    const daysPastDue = -daysToDue;
    const daysPastExpiry = -daysToExpiry;
    if (daysPastDue > 0 && daysPastDue <= 30) {
      status = "at_risk";
      riskDetail = { type: "grace", daysRemaining: Math.max(1, 30 - daysPastDue) };
    } else if (daysPastExpiry > 0 && daysPastExpiry <= 30) {
      status = "at_risk";
      riskDetail = {
        type: "grace",
        daysRemaining: Math.max(1, 30 - daysPastExpiry)
      };
    } else if (daysPastDue > 30 || daysPastExpiry > 30) {
      status = "at_risk";
      riskDetail = { type: "lapsed" };
    } else if (shortfall) {
      status = "at_risk";
      riskDetail = {
        type: "shortfall",
        shortAmount: shortfall.shortAmount,
        days: shortfall.days
      };
    } else if (daysToExpiry >= 0 && daysToExpiry <= 15) {
      status = "due_soon";
      riskDetail = { type: "expiring_soon", daysUntil: daysToExpiry };
    } else if (daysToDue >= 0 && daysToDue <= 15) {
      status = "due_soon";
      riskDetail = { type: "due_soon", daysUntil: daysToDue };
    } else {
      status = "on_track";
    }
  } else {
    status = "on_track";
  }
  const effectiveTargetDate = transfer ? transfer.byDate : item.category === "Insurance" && item.expiry ? item.expiry : item.date;
  const isTodayDeadline = diffDaysISO(todayISO, effectiveTargetDate) <= 0;
  const shortDayLabel = formatWeekdayShort(effectiveTargetDate, lang);
  const shortDateLabel = formatShortDate(effectiveTargetDate, lang);
  const fromAcc = transfer ? accounts.find((a) => a.id === transfer.fromAccountId) : void 0;
  const toAcc = transfer ? accounts.find((a) => a.id === transfer.toAccountId) : item.accountId ? accounts.find((a) => a.id === item.accountId) : void 0;
  const fromAccountLabel = fromAcc ? getAccountLabel(fromAcc, members, lang) : null;
  const toAccountLabel = toAcc ? getAccountLabel(toAcc, members, lang) : null;
  const actionLine = STRINGS[lang].formatActionLine(
    item,
    status,
    riskDetail,
    transfer ?? null,
    fromAccountLabel,
    toAccountLabel,
    shortDayLabel,
    shortDateLabel,
    isTodayDeadline
  );
  const displayTitle = buildCardDisplayTitle(item, members, accounts, lang);
  return {
    item,
    status,
    riskDetail,
    transferSuggestion: transfer ?? null,
    actionLine,
    displayTitle,
    daysFromToday
  };
}
var STATUS_PRIORITY = {
  at_risk: 0,
  due_soon: 1,
  on_track: 2,
  paid: 3
};
function evaluateHouseholdMoney(items, members, accounts, lang, todayISO = getTodayISO()) {
  const sim = simulateFamilyCashflow(items, accounts, todayISO);
  const evaluated = items.map(
    (item) => evaluateSingleItem(
      item,
      sim.itemShortfalls.get(item.id),
      sim.transfers.get(item.id),
      members,
      accounts,
      lang,
      todayISO
    )
  ).sort((a, b) => {
    const rankDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (rankDiff !== 0) return rankDiff;
    const aHasTransfer = a.transferSuggestion ? 0 : 1;
    const bHasTransfer = b.transferSuggestion ? 0 : 1;
    if (aHasTransfer !== bHasTransfer) return aHasTransfer - bHasTransfer;
    return a.item.date.localeCompare(b.item.date);
  });
  let moneyIn30d = 0;
  let moneyOut30d = 0;
  for (const ev of evaluated) {
    const { item, status } = ev;
    const delta = diffDaysISO(todayISO, item.date);
    if (item.category === "Income") {
      if (delta >= 0 && delta <= 30) {
        moneyIn30d += item.amount;
      }
    } else if (item.category === "Due" && !item.isPaid) {
      if (delta <= 30 && (delta >= 0 || item.failed || status === "at_risk")) {
        moneyOut30d += item.amount;
      }
    } else if (item.category === "Insurance" && !item.isPaid) {
      const premiumAmount = item.premium ?? item.amount;
      const expiryDelta = item.expiry ? diffDaysISO(todayISO, item.expiry) : delta;
      const inNext30 = delta >= 0 && delta <= 30 || expiryDelta >= 0 && expiryDelta <= 30;
      const inGrace = status === "at_risk" && ev.riskDetail?.type === "grace";
      if (inNext30 || inGrace) {
        moneyOut30d += premiumAmount;
      }
    }
  }
  const totalBalance = accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const gap30d = moneyIn30d - moneyOut30d;
  let assetsTotal = 0;
  let investmentsTotal = 0;
  let liabilitiesTotal = 0;
  let hasNetWorthItems = false;
  for (const item of items) {
    if (item.category === "Asset") {
      hasNetWorthItems = true;
      assetsTotal += item.amount;
    } else if (item.category === "Investment") {
      hasNetWorthItems = true;
      investmentsTotal += item.currentValue ?? item.amount;
    } else if (item.category === "Liability") {
      hasNetWorthItems = true;
      liabilitiesTotal += item.outstanding ?? item.amount;
    }
  }
  const netWorth = assetsTotal + investmentsTotal - liabilitiesTotal;
  const atRiskItems = evaluated.filter((e) => e.status === "at_risk");
  const atRiskCount = atRiskItems.length;
  const dueSoonCount = evaluated.filter((e) => e.status === "due_soon").length;
  let heroDeadlineDate = null;
  if (atRiskCount > 0) {
    const upcomingAtRiskDates = atRiskItems.map(
      (e) => e.transferSuggestion ? e.transferSuggestion.byDate : e.item.category === "Insurance" && e.item.expiry ? e.item.expiry : e.item.date
    ).filter((d) => diffDaysISO(todayISO, d) > 0).sort((a, b) => a.localeCompare(b));
    heroDeadlineDate = upcomingAtRiskDates.length > 0 ? upcomingAtRiskDates[upcomingAtRiskDates.length - 1] : todayISO;
  }
  return {
    evaluated,
    summary: {
      totalBalance,
      moneyIn30d,
      moneyOut30d,
      gap30d,
      lowestBalance30d: sim.aggregateLowestBalance,
      lowestBalanceDate30d: sim.aggregateLowestDate,
      worstAccountId: sim.worstAccountId,
      worstAccountBalance30d: sim.worstAccountBalance,
      worstAccountDate30d: sim.worstAccountDate,
      tightestAccountId: sim.worstAccountId,
      tightestAccountBalance30d: sim.worstAccountBalance,
      tightestAccountDate30d: sim.worstAccountDate,
      tightestAccountNext7dDues: sim.worstAccountNext7dDues,
      allAccountsNonNegative30d: sim.allAccountsNonNegative30d,
      heroDeadlineDate,
      accountSummaries: sim.accountSummaries,
      dailyTimeline: sim.dailyTimeline,
      headlineRescueDay: sim.headlineRescueDay,
      assetsTotal,
      investmentsTotal,
      liabilitiesTotal,
      netWorth,
      hasNetWorthItems,
      atRiskCount,
      dueSoonCount
    }
  };
}
function memberInvolvesItem(memberId, item, accounts) {
  if (item.ownerMemberId === memberId) return true;
  if (!item.accountId) return false;
  const acc = accounts.find((a) => a.id === item.accountId);
  return acc ? acc.holderId === memberId : false;
}

// src/engine/householdTools.ts
function norm(value) {
  return value.trim().toLowerCase();
}
function getFriendlyAccountName(account, members) {
  const holder = members.find((m) => m.id === account.holderId);
  const holderShort = holder ? holder.shortLabelEn : "Family";
  return `${holderShort}'s ${account.bank}`;
}
function accountHasNominee(account) {
  if (Array.isArray(account.nominees) && account.nominees.length > 0) {
    return true;
  }
  return typeof account.nominee === "string" && account.nominee.trim().length > 0;
}
function parseRupeeValue(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[₹,\s]/g, "");
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return Math.round(parsed);
  }
  return 0;
}
function findMemberByQuery(query, members) {
  const q = norm(query);
  if (!q) return null;
  const aliases = {
    aarav: ["aarav", "self", "me", "my", "you", "\u0906\u0930\u0935", "\u092E\u0947\u0930\u093E", "\u0916\u0941\u0926"],
    priya: ["priya", "spouse", "wife", "\u092A\u094D\u0930\u093F\u092F\u093E", "\u092A\u0924\u094D\u0928\u0940"],
    rajesh: ["rajesh", "papa", "father", "dad", "\u092A\u093E\u092A\u093E", "\u092A\u093F\u0924\u093E", "\u0930\u093E\u091C\u0947\u0936"],
    sunita: ["sunita", "mummy", "mother", "mom", "\u092E\u092E\u094D\u092E\u0940", "\u092E\u093E\u0901", "\u092E\u093E\u0924\u093E", "\u0938\u0941\u0928\u0940\u0924\u093E"],
    rohan: ["rohan", "son", "child", "student", "\u0930\u094B\u0939\u0928", "\u092C\u0947\u091F\u093E"],
    alex: ["arjun", "alex", "self", "me", "my", "you", "\u0905\u0930\u094D\u091C\u0941\u0928", "\u092E\u0947\u0930\u093E"],
    maria: ["sunita", "mom", "mother", "mummy", "maria", "\u092E\u093E\u0901", "\u092E\u092E\u094D\u092E\u0940", "\u0938\u0941\u0928\u0940\u0924\u093E"],
    david: ["rajesh", "dad", "father", "papa", "david", "\u092A\u093E\u092A\u093E", "\u092A\u093F\u0924\u093E", "\u0930\u093E\u091C\u0947\u0936"],
    sam: ["riya", "sister", "sam", "college", "\u0930\u093F\u092F\u093E", "\u092C\u0939\u0928"]
  };
  for (const member of members) {
    if (norm(member.id) === q || norm(member.name) === q || norm(member.shortLabelEn) === q || norm(member.shortLabelHi) === q || norm(member.shortLabelEn).includes(q)) {
      return member;
    }
    const list = aliases[member.id] ?? [];
    if (list.some((alias) => q.includes(alias) || alias.includes(q))) {
      return member;
    }
  }
  return null;
}
function findAccountByQuery(query, accounts, members) {
  const q = norm(query);
  if (!q) return null;
  for (const acc of accounts) {
    const holder = members.find((m) => m.id === acc.holderId);
    const friendly = norm(getFriendlyAccountName(acc, members));
    const bank = norm(acc.bank);
    const last4 = norm(acc.last4);
    const holderName = holder ? norm(holder.name) : "";
    const holderShort = holder ? norm(holder.shortLabelEn) : "";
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
  for (const acc of accounts) {
    if (q.includes(norm(acc.bank)) || norm(acc.bank).includes(q)) {
      return acc;
    }
  }
  const member = findMemberByQuery(q, members);
  if (member) {
    return accounts.find((a) => a.holderId === member.id) ?? null;
  }
  return null;
}
function serializeEvaluatedItem(ev, members, accounts) {
  const owner = members.find((m) => m.id === ev.item.ownerMemberId);
  const account = ev.item.accountId ? accounts.find((a) => a.id === ev.item.accountId) : null;
  const fromAcc = ev.transferSuggestion ? accounts.find((a) => a.id === ev.transferSuggestion?.fromAccountId) : null;
  const toAcc = ev.transferSuggestion ? accounts.find((a) => a.id === ev.transferSuggestion?.toAccountId) : null;
  const primaryAmount = ev.item.category === "Insurance" && ev.item.premium !== void 0 ? ev.item.premium : ev.item.category === "Investment" && ev.item.currentValue !== void 0 ? ev.item.currentValue : ev.item.category === "Liability" && ev.item.outstanding !== void 0 ? ev.item.outstanding : ev.item.amount;
  return {
    id: ev.item.id,
    title: ev.displayTitle,
    name: ev.item.name,
    provider: ev.item.provider,
    category: ev.item.category,
    ownerName: owner ? `${owner.name} (${owner.shortLabelEn})` : ev.item.owner,
    accountLabel: account ? getFriendlyAccountName(account, members) : "Unassigned",
    amount: primaryAmount,
    amountFormatted: formatINR(primaryAmount),
    date: ev.item.date,
    dateFormatted: formatShortDate(ev.item.date, "en"),
    weekday: formatWeekdayShort(ev.item.date, "en"),
    daysFromToday: ev.daysFromToday,
    status: ev.status,
    isPaid: Boolean(ev.item.isPaid),
    failed: Boolean(ev.item.failed),
    autoDebit: Boolean(ev.item.autoDebit),
    riskDetail: ev.riskDetail,
    actionLine: ev.actionLine,
    suggestedTransfer: ev.transferSuggestion ? {
      fromAccount: fromAcc ? getFriendlyAccountName(fromAcc, members) : ev.transferSuggestion.fromAccountId,
      toAccount: toAcc ? getFriendlyAccountName(toAcc, members) : ev.transferSuggestion.toAccountId,
      amount: ev.transferSuggestion.amount,
      amountFormatted: formatINR(ev.transferSuggestion.amount),
      byDate: ev.transferSuggestion.byDate,
      byWeekday: formatWeekdayShort(ev.transferSuggestion.byDate, "en")
    } : null
  };
}
function createHouseholdToolExecutor(snapshot) {
  const members = Array.isArray(snapshot.members) ? snapshot.members : [];
  const accounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];
  const items = Array.isArray(snapshot.items) ? snapshot.items : [];
  const todayISO = snapshot.todayISO || getTodayISO();
  const evalLanguage = snapshot.language === "hi" ? "hi" : "en";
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
      const needsCheck = p.check === true || /check/i.test(String(p.state ?? ""));
      const worth = typeof p.worth === "number" && Number.isFinite(p.worth) ? Math.round(p.worth) : /out/i.test(String(p.state ?? "")) ? -amount : amount;
      return {
        title: String(p.title ?? "").trim(),
        holder: p.holder ? String(p.holder).trim() : null,
        amount: p.amount === null ? null : amount,
        amountFormatted: p.amount === null ? null : formatINR(amount),
        worth,
        worthFormatted: formatINR(worth),
        needsCheck,
        state: String(p.state ?? (needsCheck ? "check this" : "kept")),
        say: String(p.say ?? ""),
        next: String(p.next ?? "")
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
      papers: serialized
    };
  }
  function get_overview() {
    const worstAcc = summary.worstAccountId ? accounts.find((a) => a.id === summary.worstAccountId) : null;
    const topRisks = evaluated.filter((ev) => ev.status === "at_risk").slice(0, 3).map((ev) => serializeEvaluatedItem(ev, members, accounts));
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
        )
      };
    });
    const accountsWithoutNominee = accountOverviews.filter((a) => a.nomineeMissing).map((a) => ({
      accountLabel: a.accountLabel,
      holderName: a.holderName,
      bank: a.bank,
      balance: a.balance,
      balanceFormatted: a.balanceFormatted,
      nextStep: `Add a nominee on ${a.accountLabel}`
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
      worstAccountLabel: worstAcc ? getFriendlyAccountName(worstAcc, members) : null,
      worstAccountBalance30d: summary.worstAccountBalance30d,
      worstAccountBalance30dFormatted: formatINR(summary.worstAccountBalance30d),
      worstAccountShortfall: summary.worstAccountBalance30d < 0 ? Math.abs(summary.worstAccountBalance30d) : 0,
      worstAccountShortfallFormatted: summary.worstAccountBalance30d < 0 ? formatINR(Math.abs(summary.worstAccountBalance30d)) : formatINR(0),
      worstAccountDate30d: summary.worstAccountDate30d,
      atRiskCount: summary.atRiskCount,
      dueSoonCount: summary.dueSoonCount,
      missingNomineeCount: accountsWithoutNominee.length,
      accountsWithoutNominee,
      heroDeadlineDate: summary.heroDeadlineDate,
      heroDeadlineWeekday: summary.heroDeadlineDate ? formatWeekdayShort(summary.heroDeadlineDate, "en") : null,
      accounts: accountOverviews,
      topRisks
    };
  }
  function get_member(name) {
    const member = findMemberByQuery(name, members);
    if (!member) {
      return {
        found: false,
        message: `No family member matched "${name}".`,
        availableMembers: members.map((m) => `${m.name} (${m.shortLabelEn})`)
      };
    }
    const memberAccounts = accounts.filter((a) => a.holderId === member.id).map((acc) => {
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
        )
      };
    });
    const memberItems = evaluated.filter((ev) => memberInvolvesItem(member.id, ev.item, accounts)).map((ev) => serializeEvaluatedItem(ev, members, accounts));
    return {
      found: true,
      member: {
        id: member.id,
        name: member.name,
        shortLabelEn: member.shortLabelEn,
        shortLabelHi: member.shortLabelHi
      },
      accounts: memberAccounts,
      missingNomineeCount: memberAccounts.filter((a) => a.nomineeMissing).length,
      items: memberItems
    };
  }
  function get_account(nameOrBank) {
    const account = findAccountByQuery(nameOrBank, accounts, members);
    if (!account) {
      return {
        found: false,
        message: `No bank account matched "${nameOrBank}".`,
        availableAccounts: accounts.map((a) => getFriendlyAccountName(a, members))
      };
    }
    const holder = members.find((m) => m.id === account.holderId);
    const accSummary = summary.accountSummaries[account.id];
    const linkedItems = evaluated.filter((ev) => ev.item.accountId === account.id).map((ev) => serializeEvaluatedItem(ev, members, accounts));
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
      items: linkedItems
    };
  }
  function list_items(filter, memberName) {
    let filtered = [];
    if (filter === "at_risk") {
      filtered = evaluated.filter((ev) => ev.status === "at_risk");
    } else if (filter === "dues") {
      filtered = evaluated.filter(
        (ev) => (ev.item.category === "Due" || ev.item.category === "Insurance") && !ev.item.isPaid
      );
    } else if (filter === "income") {
      filtered = evaluated.filter((ev) => ev.item.category === "Income");
    } else if (filter === "member") {
      const m = memberName ? findMemberByQuery(memberName, members) : null;
      filtered = m ? evaluated.filter((ev) => memberInvolvesItem(m.id, ev.item, accounts)) : evaluated;
    } else {
      filtered = evaluated;
    }
    const serialized = filtered.map(
      (ev) => serializeEvaluatedItem(ev, members, accounts)
    );
    const totalAmount = serialized.reduce((sum, it) => sum + it.amount, 0);
    return {
      filter,
      count: serialized.length,
      totalAmount,
      totalAmountFormatted: formatINR(totalAmount),
      items: serialized
    };
  }
  function simulate_transfer(fromAccountQuery, toAccountQuery, amount, date) {
    const fromAcc = findAccountByQuery(fromAccountQuery, accounts, members);
    const toAcc = findAccountByQuery(toAccountQuery, accounts, members);
    if (!fromAcc || !toAcc) {
      return {
        ok: false,
        message: "Could not identify both source and destination accounts.",
        availableAccounts: accounts.map((a) => getFriendlyAccountName(a, members))
      };
    }
    if (fromAcc.id === toAcc.id) {
      return {
        ok: false,
        message: "Source and destination accounts must be different."
      };
    }
    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    const transferDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : todayISO;
    const beforeFrom = summary.accountSummaries[fromAcc.id];
    const beforeTo = summary.accountSummaries[toAcc.id];
    let simAccounts = accounts.map((a) => ({ ...a }));
    let simItems = items.map((it) => ({ ...it }));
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
          id: "sim-transfer-out",
          category: "Due",
          name: "Simulated Transfer Out",
          provider: fromAcc.bank,
          amount: cleanAmount,
          date: transferDate,
          frequency: "once",
          owner: "Self",
          ownerMemberId: fromAcc.holderId,
          accountId: fromAcc.id,
          confidence: 1,
          sourceQuotes: { amount: formatINR(cleanAmount), date: transferDate },
          explanationEn: "Simulated transfer debit.",
          explanationHi: "\u0938\u093F\u092E\u094D\u092F\u0941\u0932\u0947\u091F\u0947\u0921 \u091F\u094D\u0930\u093E\u0902\u0938\u092B\u0930 \u0921\u0947\u092C\u093F\u091F\u0964",
          autoDebit: true,
          isPaid: false
        },
        {
          id: "sim-transfer-in",
          category: "Income",
          name: "Simulated Transfer In",
          provider: toAcc.bank,
          amount: cleanAmount,
          date: transferDate,
          frequency: "once",
          owner: "Self",
          ownerMemberId: toAcc.holderId,
          accountId: toAcc.id,
          confidence: 1,
          sourceQuotes: { amount: formatINR(cleanAmount), date: transferDate },
          explanationEn: "Simulated transfer credit.",
          explanationHi: "\u0938\u093F\u092E\u094D\u092F\u0941\u0932\u0947\u091F\u0947\u0921 \u091F\u094D\u0930\u093E\u0902\u0938\u092B\u0930 \u0915\u094D\u0930\u0947\u0921\u093F\u091F\u0964",
          incomeStatus: "expected"
        }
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
        householdAtRiskCount: summary.atRiskCount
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
        householdAtRiskCount: afterEval.summary.atRiskCount
      }
    };
  }
  function executeTool(name, args = {}) {
    switch (name) {
      case "get_overview":
        return get_overview();
      case "get_member":
        return get_member(String(args.name ?? ""));
      case "get_account":
        return get_account(String(args.name_or_bank ?? args.account ?? ""));
      case "list_items": {
        const rawFilter = String(args.filter ?? "at_risk").toLowerCase();
        const validFilter = rawFilter === "at_risk" || rawFilter === "dues" || rawFilter === "income" || rawFilter === "member" ? rawFilter : "at_risk";
        return list_items(
          validFilter,
          typeof args.member_name === "string" ? args.member_name : void 0
        );
      }
      case "list_papers":
        return list_papers();
      case "simulate_transfer":
        return simulate_transfer(
          String(args.from_account ?? ""),
          String(args.to_account ?? ""),
          Number(args.amount ?? 0),
          typeof args.date === "string" ? args.date : void 0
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
    getAccountLabel: (acc) => getAccountLabel(acc, members, evalLanguage)
  };
}

// src/engine/nomineeCheck.ts
function checkNominees(accounts) {
  return accounts.map((a) => {
    const list = a.nominees ?? [];
    const totalShare = list.reduce((sum, n) => sum + n.share, 0);
    let status = "ok";
    if (list.length === 0) status = "none";
    else if (totalShare !== 100) status = "shares";
    else if (list.some((n) => n.isMinor && !n.guardian)) status = "minor";
    return { accountId: a.id, status, totalShare };
  });
}

// src/agentic/householdEngine.ts
var VIEWS = ["landing", "home", "family", "inbox", "ask", "sources", "stack"];
function demoSnapshot(todayISO = getTodayISO()) {
  return {
    members: INITIAL_FAMILY_MEMBERS,
    accounts: INITIAL_FAMILY_ACCOUNTS,
    items: createInitialHouseholdItems(todayISO),
    language: "en",
    todayISO
  };
}
function nomineeReport(snapshot) {
  const executor = createHouseholdToolExecutor(snapshot);
  const results = checkNominees(snapshot.accounts);
  const meaning = {
    ok: "Nominee set and shares add up to 100%.",
    none: "No nominee on file.",
    shares: "Nominee shares do not add up to 100%.",
    minor: "A minor nominee has no guardian named."
  };
  return {
    ok: true,
    accounts: results.map((r) => {
      const account = snapshot.accounts.find((a) => a.id === r.accountId);
      return {
        account: account ? executor.getAccountLabel(account) : r.accountId,
        status: r.status,
        totalShare: r.totalShare,
        meaning: meaning[r.status]
      };
    }),
    needsAttention: results.filter((r) => r.status !== "ok").length
  };
}
function runAction(name, args, snapshot) {
  if (name === "check_nominees") return nomineeReport(snapshot);
  const result = createHouseholdToolExecutor(snapshot).executeTool(name, args);
  if (result && typeof result === "object" && "error" in result && !("ok" in result)) {
    return { ok: false, reason: String(result.error) };
  }
  return result;
}
export {
  VIEWS,
  demoSnapshot,
  nomineeReport,
  runAction
};
