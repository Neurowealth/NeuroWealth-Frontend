/**
 * auth-provider-factory.ts
 *
 * Factory for creating auth provider instances.
 * Currently returns mockAuth across all environments pending real backend adapter implementation.
 * Setting AUTH_PROVIDER=real in production is not yet supported and will throw.
 */

import type { AuthAdapter } from "./auth-adapter";
import { mockAuth } from "./mock-auth";

/**
 * Get the current auth adapter instance.
 * Currently returns mockAuth across all environments as no real backend adapter exists yet.
 *
 * @throws Error if NODE_ENV is "production" and AUTH_PROVIDER is "real", since no real
 * backend auth adapter is implemented yet. This fails fast rather than silently falling
 * back to mock auth.
 */
export function getAuthAdapter(): AuthAdapter {
    if (process.env.NODE_ENV === "production" && process.env.AUTH_PROVIDER === "real") {
        throw new Error("AUTH_PROVIDER=real requested but no real auth adapter is implemented yet");
    }
    return mockAuth;
}