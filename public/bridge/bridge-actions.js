// The reads this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls Make it Count, the bridge loads it in a hidden frame on this site's origin, which
// has no page. Only the names in the manifest's "actions.agentTools" reach a partner.
//
// A partner never sees a visitor's own household: every shared read runs on the
// fictional demo family, the same one the public landing page shows.
import { demoSnapshot, runAction } from "../agentic/household-engine.js";

/**
 * Shares the demo household's reads with partner sites.
 */
class BridgeActions {
  /**
   * Every site on the web. The shared reads return only the fictional demo family that
   * the public page already shows, so any site may read them. No write is shared.
   */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.shared("get_overview",
      "Read the Make it Count demo family's money picture for the next 30 days: balances, net worth, money in and out, the lowest balance and which account runs short. The family is fictional. Changes nothing.",
      { type: "object", properties: {}, additionalProperties: false }));
    actions.register(BridgeActions.shared("list_items",
      "List the Make it Count demo family's bills, EMIs, premiums and income: filter at_risk, dues, income, or member with member_name. The family is fictional. Changes nothing.",
      {
        type: "object",
        additionalProperties: false,
        required: ["filter"],
        properties: {
          filter: { type: "string", enum: ["at_risk", "dues", "income", "member"], description: "Which items to list." },
          member_name: { type: "string", maxLength: 60, description: "Only with filter member." },
        },
      }));
    actions.register(BridgeActions.shared("check_nominees",
      "Check the Make it Count demo family's account nominees for gaps. The family is fictional. Changes nothing.",
      { type: "object", properties: {}, additionalProperties: false }));
  }

  static shared(name, description, inputSchema) {
    return {
      name,
      description,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema,
      execute: (args) => JSON.parse(JSON.stringify(runAction(name, args || {}, demoSnapshot()))),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
