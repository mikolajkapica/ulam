import * as v from "valibot";
import { command, getRequestEvent, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import {
  createStripeCheckoutSessionForUser,
  createStripePortalSessionForUser,
  getBillingSummaryForUser,
} from "$lib/server/billing/service";
import {
  getAuthenticatedUserOrThrow,
} from "$lib/server/context";

export const getBillingSummary = query(async () => {
  const event = getRequestEvent();
  if (!event.locals.session) {
    throw redirect(302, "/auth");
  }

  const user = getAuthenticatedUserOrThrow();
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
