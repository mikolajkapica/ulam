import * as v from "valibot";
import { command, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import {
  createStripeCheckoutSessionForUser,
  createStripePortalSessionForUser,
  getBillingSummaryForUser,
} from "$lib/features/billing/server/service";
import { getAuthenticatedUserOrThrow, getUser } from "$lib/server/context";

export const getBillingSummary = query(async () => {
  const user = getUser();
  if (!user) {
    throw redirect(302, "/auth");
  }

  return getBillingSummaryForUser(user.id);
});

export const createStripeCheckoutSession = command(v.object({}), async () => {
  const user = getAuthenticatedUserOrThrow();

  return createStripeCheckoutSessionForUser(user);
});

export const createStripePortalSession = command(v.object({}), async () => {
  const user = getAuthenticatedUserOrThrow();

  return createStripePortalSessionForUser(user);
});
