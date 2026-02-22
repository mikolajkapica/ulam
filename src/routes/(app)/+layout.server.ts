import { redirect } from "@sveltejs/kit";
export const load = async ({ locals }: { locals: App.Locals }) => {
  if (!locals.session) {
    throw redirect(302, "/auth");
  }

  return {
    session: locals.session,
    user: locals.user ?? null,
  };
};
