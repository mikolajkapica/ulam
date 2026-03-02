import { error } from "@sveltejs/kit";
import { getServerContext } from "$lib/server/context-internal";

export function getUser() {
  const { event } = getServerContext();
  const user = event.locals.user;

  if (!user || typeof user.id !== "string" || typeof user.email !== "string") {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: typeof user.name === "string" ? user.name : null,
    origin: event.url.origin,
  };
}

export function getAuthenticatedUserOrThrow() {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return user;
}
