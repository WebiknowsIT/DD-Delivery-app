import { useAgentStore } from "../store/agentStore";
import { useAuthStore } from "../store/authStore";

let bootstrapPromise = null;
let bootstrapToken = null;

export function ensureSessionBootstrap() {
  const auth = useAuthStore.getState();

  if (!auth.hydrated) {
    return Promise.reject(new Error("AUTH_NOT_HYDRATED"));
  }

  if (!auth.token) {
    return Promise.resolve({ authenticated: false });
  }

  const requestedToken = auth.token;

  // Reuse a pending bootstrap only for the same session.
  if (bootstrapPromise && bootstrapToken === requestedToken) {
    return bootstrapPromise;
  }

  bootstrapToken = requestedToken;

  const promise = runBootstrap(requestedToken);

  bootstrapPromise = promise.finally(() => {
    // Do not clear a newer session's pending promise.
    if (bootstrapToken === requestedToken) {
      bootstrapPromise = null;
      bootstrapToken = null;
    }
  });

  return bootstrapPromise;
}

async function runBootstrap(requestedToken) {
  const assertSameSession = () => {
    const currentToken = useAuthStore.getState().token;

    if (!currentToken || currentToken !== requestedToken) {
      throw new Error("SESSION_EXPIRED");
    }
  };

  try {
    assertSameSession();

    // Load the profile if missing.
    if (!useAgentStore.getState().profile) {
      await useAgentStore.getState().getProfile();
    }

    assertSameSession();

    if (!useAgentStore.getState().profile) {
      throw new Error("PROFILE_UNAVAILABLE");
    }

    // Load app status if it has not been fetched successfully.
    const auth = useAuthStore.getState();

    if (!auth.appStatusFetched) {
      const result = await auth.fetchAppStatus();

      if (result?.error) {
        throw new Error(result.message || "Unable to load account status");
      }
    }

    assertSameSession();

    return { authenticated: true };
  } catch (error) {
    const status = error?.response?.status;
    const message = String(
      error?.message || error?.response?.data?.message || "",
    );

    const isAuthError =
      status === 401 || message.toLowerCase().includes("session expired");

    if (isAuthError) {
      // Only clear the session that actually failed.
      if (useAuthStore.getState().token === requestedToken) {
        useAgentStore.getState().clearAgentData();
        await useAuthStore.getState().logout(requestedToken);
      }

      throw new Error("SESSION_EXPIRED");
    }

    // Network and other recoverable errors propagate to the caller.
    throw error;
  }
}
