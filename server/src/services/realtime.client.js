/**
 * Publish events to the realtime microservice (services/realtime).
 * Optional: does nothing unless REALTIME_URL and INTERNAL_API_KEY are set.
 * Fire-and-forget with a short timeout, so a slow or missing realtime
 * service never delays or breaks an API request; clients fall back to polling.
 */
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export function realtimeEnabled() {
    return Boolean(env.REALTIME_URL && env.INTERNAL_API_KEY);
}

export function publishRealtime(userIds, event, data = {}) {
    if (!realtimeEnabled() || !userIds?.length) return;
    fetch(`${env.REALTIME_URL.replace(/\/$/, "")}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-key": env.INTERNAL_API_KEY },
        body: JSON.stringify({ userIds: userIds.map(String), event, data }),
        signal: AbortSignal.timeout(2000)
    }).catch(error => logger.debug(`Realtime publish skipped: ${error.message}`));
}
