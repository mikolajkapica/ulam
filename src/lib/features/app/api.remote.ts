import { getRequestEvent, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import { ensureRootCollectionForUser } from "$lib/server/db/bootstrap";

function getAuthenticatedUserOrRedirect() {
  const event = getRequestEvent();

  if (!event.locals.session) {
    throw redirect(302, "/auth");
  }

  const user = event.locals.user ?? null;
  const userId = typeof user?.id === "string" ? user.id : null;

  if (!userId) {
    throw redirect(302, "/auth");
  }

  return { user, userId };
}

export const getAppViewer = query(async () => {
  const { user } = getAuthenticatedUserOrRedirect();
  return user;
});

export const getAppRootCollectionId = query(async () => {
  const { userId } = getAuthenticatedUserOrRedirect();
  return ensureRootCollectionForUser(userId);
});
