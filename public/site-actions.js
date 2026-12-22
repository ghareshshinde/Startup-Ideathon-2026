// Registers Make it Count's household operations with the Open Agentic Web runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each read runs the same deterministic household engine that the app and its voice
// line use (agentic/household-engine.js, built from src/agentic/householdEngine.ts),
// on the household the visitor is looking at. Before the app has loaded, or when the
// page has no app, it reads the fictional demo family instead. Nothing here moves money.
import { VIEWS, demoSnapshot, runAction } from "./agentic/household-engine.js";

/**
 * Describes the Make it Count page's operations as actions the agents can call.
 *
 * Reads return {ok: false, reason} for input the engine cannot match and change nothing.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.overviewAction());
    actions.register(SiteActions.memberAction());
    actions.register(SiteActions.accountAction());
    actions.register(SiteActions.itemsAction());
    actions.register(SiteActions.transferAction());
    actions.register(SiteActions.nomineeAction());
    actions.register(SiteActions.showViewAction());
  }

  /**
   * The household on screen, or the demo family when the app has not loaded.
   *
   * :return: A household snapshot.
   */
  static snapshot() {
    const page = typeof window !== "undefined" ? window.SaarthiAgentPage : undefined;
    return page ? page.snapshot() : demoSnapshot();
  }

  /**
   * Run one engine read on the current household.
   *
   * :param name: The engine tool name.
   * :param args: Its arguments.
   * :return: The engine result as plain JSON data.
   */
  static read(name, args) {
    const live = typeof window !== "undefined" && Boolean(window.SaarthiAgentPage);
    const result = runAction(name, args || {}, SiteActions.snapshot());
    return JSON.parse(JSON.stringify({ household: live ? "the household on screen" : "the fictional demo family", ...result }));
  }

  static overviewAction() {
    return {
      name: "get_overview",
      description: "Read the household's money picture for the next 30 days: today's date, balances, net worth, money in and out, the lowest balance and when, which account runs short, what is at risk, and every family member and account. Changes nothing. Call it first in every turn that talks about this family's money.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => SiteActions.read("get_overview", {}),
    };
  }

  static memberAction() {
    return {
      name: "get_member",
      description: "Read one family member's accounts, dues, income and risks. Use a name from website_get_overview. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: { name: { type: "string", maxLength: 60, description: "The member's name or relation, such as Priya or Dadi." } },
      },
      execute: (args) => SiteActions.read("get_member", args),
    };
  }

  static accountAction() {
    return {
      name: "get_account",
      description: "Read one bank account: holder, balance, the dues and income that hit it, and its lowest balance in the next 30 days. Use a holder or bank name from website_get_overview. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name_or_bank"],
        properties: { name_or_bank: { type: "string", maxLength: 60, description: "Holder or bank, such as Aarav HDFC or SBI." } },
      },
      execute: (args) => SiteActions.read("get_account", args),
    };
  }

  static itemsAction() {
    return {
      name: "list_items",
      description: "List the household's bills, EMIs, premiums and income. Filter at_risk for items that would bounce or be missed, dues for everything going out, income for money coming in, or member with member_name for one person. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["filter"],
        properties: {
          filter: { type: "string", enum: ["at_risk", "dues", "income", "member"], description: "Which items to list." },
          member_name: { type: "string", maxLength: 60, description: "Only with filter member: the member's name." },
        },
      },
      execute: (args) => SiteActions.read("list_items", args),
    };
  }

  static transferAction() {
    return {
      name: "simulate_transfer",
      description: "Work out what happens if the family moves money between two of its own accounts: whether it covers the shortfall and how many items stay at risk. It is a what-if only: it moves no money and changes nothing on the page. Say so when you report it.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["from_account", "to_account", "amount"],
        properties: {
          from_account: { type: "string", maxLength: 60, description: "Holder or bank of the account money leaves." },
          to_account: { type: "string", maxLength: 60, description: "Holder or bank of the account money reaches." },
          amount: { type: "number", minimum: 1, maximum: 10000000, description: "Amount in rupees." },
          date: { type: "string", maxLength: 10, description: "YYYY-MM-DD, or leave it out for today." },
        },
      },
      execute: (args) => SiteActions.read("simulate_transfer", args),
    };
  }

  static nomineeAction() {
    return {
      name: "check_nominees",
      description: "Check every family account's nominee: missing, shares that do not add up to 100%, or a minor without a guardian. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => SiteActions.read("check_nominees", {}),
    };
  }

  static showViewAction() {
    return {
      name: "show_view",
      description: "Open one screen of the app for the visitor when they ask to see it: home (today's money), family (members and accounts), inbox (bills and letters), ask (questions), sources (where numbers come from) or stack (how it is built). The visitor can go back with the page's own tabs.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["view"],
        properties: { view: { type: "string", enum: VIEWS.filter((v) => v !== "landing"), description: "The screen to open." } },
      },
      execute: SiteActions.showView,
    };
  }

  static showView(args) {
    const page = typeof window !== "undefined" ? window.SaarthiAgentPage : undefined;
    if (!page) {
      return { ok: false, reason: "The app has not loaded yet, so no screen can be opened. Ask the visitor to wait a moment." };
    }
    return page.showView(args.view);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
