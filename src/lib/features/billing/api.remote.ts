import * as v from "valibot";
import { command, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import {
  createStripeCheckoutSessionForUser,
  createStripePortalSessionForUser,
  getBillingSummaryForUser,
} from "$lib/features/billing/server/service";
import { getAuthenticatedUserOrThrow, getUser } from "$lib/server/context";

function billingCommand(
  action: (
    user: ReturnType<typeof getAuthenticatedUserOrThrow>,
  ) => Promise<unknown>,
) {
  return command(v.object({}), async () => {
    const user = getAuthenticatedUserOrThrow();
    return action(user);
  });
}

export const getBillingSummary = query(async () => {
  const user = getUser();
  if (!user) {
    throw redirect(302, "/auth");
  }

  return getBillingSummaryForUser(user.id);
});

export const createStripeCheckoutSession = billingCommand((user) =>
  createStripeCheckoutSessionForUser(user),
);

export const createStripePortalSession = billingCommand((user) =>
  createStripePortalSessionForUser(user),
);
