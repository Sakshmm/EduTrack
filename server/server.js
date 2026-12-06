/**
 * EduTrack API entry point.
 *
 * Connects to MongoDB, starts the HTTP server, and shuts both down cleanly
 * on SIGINT/SIGTERM (Ctrl+C locally, `docker stop` in a container), so
 * in-flight requests finish before the process exits.
 */
import { env } from "./src/config/env.js";
import { connectDB, disconnectDB } from "./src/config/db.js";
import { createApp } from "./src/app.js";
import { logger } from "./src/utils/logger.js";
import { startDeadlineReminderJob } from "./src/jobs/deadlineReminders.js";
import { initCache, closeCache } from "./src/services/cache.service.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function start() {
    try {
        await connectDB();
        await initCache();
    } catch (error) {
        logger.error(`Server startup failed: ${error.message}`);
        process.exit(1);
    }

    const server = createApp().listen(env.PORT, () => {
        logger.info(`EduTrack running at http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });

    // Background job (timer is unref'd, so it never keeps the process alive).
    const stopReminders = env.isTest ? () => {} : startDeadlineReminderJob();

    let shuttingDown = false;

    async function shutdown(signal) {
        if (shuttingDown) return;
        shuttingDown = true;
        logger.info(`${signal} received, shutting down...`);

        stopReminders();
        // Force-exit if connections refuse to drain.
        setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

        server.close(async () => {
            await disconnectDB();
            await closeCache();
            logger.info("Shutdown complete.");
            process.exit(0);
        });
    }

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", reason => {
    logger.error("Unhandled promise rejection", { reason: reason?.stack || String(reason) });
});

process.on("uncaughtException", error => {
    // State may be corrupt after an uncaught exception: log and exit so the
    // process manager (Docker, PM2, the platform) restarts a clean process.
    logger.error("Uncaught exception", { stack: error.stack });
    process.exit(1);
});

start();
