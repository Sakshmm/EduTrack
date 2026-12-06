/**
 * In-process domain events (Node.js EventEmitter).
 *
 * Controllers announce what happened ("assignment.created",
 * "submission.graded", ...) and return their response immediately;
 * listeners (notifications, later: cache invalidation, emails) react
 * independently. The controller never needs to know who is listening.
 *
 * Listeners are async. `captureRejections: true` routes a rejected listener
 * promise to the "error" event instead of crashing the process with an
 * unhandled rejection, and the error is logged there.
 *
 * Events and payloads:
 *   course.enrolled      { course, studentIds }
 *   assignment.created   { assignment }
 *   assignment.updated   { assignment, changes }
 *   submission.created   { submission, assignment }
 *   submission.graded    { submission, assignment }
 *   attendance.recorded  { session, course }
 */
import { EventEmitter } from "node:events";
import { logger } from "../utils/logger.js";

class DomainEvents extends EventEmitter {
    constructor() {
        super({ captureRejections: true });
        this.setMaxListeners(50);
        this.on("error", error => logger.error(`Event listener failed: ${error.message}`, { stack: error.stack }));
    }

    /** Resolves once every listener for `event` has settled (used by tests). */
    async emitAndWait(event, payload) {
        await Promise.allSettled(this.listeners(event).map(listener => listener(payload)));
    }
}

export const events = new DomainEvents();
