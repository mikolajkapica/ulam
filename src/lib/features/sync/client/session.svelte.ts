import { browser } from "$app/environment";

const LAST_USER_ID_KEY = "ulam:last-user-id";
const LAST_USER_PROFILE_KEY = "ulam:last-user-profile";

type RememberedUserProfile = {
  id: string | null;
  name: string | null;
  email: string | null;
  image: string | null;
};

function readRememberedUserIdFromStorage() {
  if (!browser) {
    return null;
  }

  return localStorage.getItem(LAST_USER_ID_KEY);
}

export const rememberedUserId = $state({
  value: readRememberedUserIdFromStorage() as string | null,
});

if (browser) {
  window.addEventListener("storage", (event) => {
    if (event.key === LAST_USER_ID_KEY) {
      rememberedUserId.value = readRememberedUserIdFromStorage();
    }
  });
}

export function rememberUserId(userId: string) {
  if (!browser) {
    return;
  }

  localStorage.setItem(LAST_USER_ID_KEY, userId);
  rememberedUserId.value = userId;
}

export function getRememberedUserId() {
  if (!browser) {
    return null;
  }

  return rememberedUserId.value;
}

export function clearRememberedUserId() {
  if (!browser) {
    return;
  }

  localStorage.removeItem(LAST_USER_ID_KEY);
  rememberedUserId.value = null;
}

export function rememberUserProfile(input: {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}) {
  if (!browser) {
    return;
  }

  const profile: RememberedUserProfile = {
    id: input.id ?? null,
    name: input.name ?? null,
    email: input.email ?? null,
    image: input.image ?? null,
  };

  if (profile.id) {
    rememberUserId(profile.id);
  }

  localStorage.setItem(LAST_USER_PROFILE_KEY, JSON.stringify(profile));
}

export function getRememberedUserProfile(): RememberedUserProfile | null {
  if (!browser) {
    return null;
  }

  const raw = localStorage.getItem(LAST_USER_PROFILE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<RememberedUserProfile>;
    return {
      id: typeof parsed.id === "string" ? parsed.id : null,
      name: typeof parsed.name === "string" ? parsed.name : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
      image: typeof parsed.image === "string" ? parsed.image : null,
    };
  } catch {
    return null;
  }
}

export function clearRememberedUserProfile() {
  if (!browser) {
    return;
  }

  localStorage.removeItem(LAST_USER_PROFILE_KEY);
}
