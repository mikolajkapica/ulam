import * as v from "valibot";
import { command, query } from "$app/server";
import { error, redirect } from "@sveltejs/kit";
import {
  createStripeCheckoutSessionForUser,
  createStripePortalSessionForUser,
  getBillingSummaryForUser,
} from "$lib/features/billing/server/service";
import { getUser } from "$lib/server/context";

export const getBillingSummary = query(async () => {
  const user = getUser();
  if (!user) {
    throw redirect(302, "/auth");
  }

  return getBillingSummaryForUser(user.id);
});

export const createStripeCheckoutSession = command(v.object({}), async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return createStripeCheckoutSessionForUser(user);
});

export const createStripePortalSession = command(v.object({}), async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return createStripePortalSessionForUser(user);
});
