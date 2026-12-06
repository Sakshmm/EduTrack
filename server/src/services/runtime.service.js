/**
 * Runtime information from Node.js global objects and core modules,
 * used by GET /api/health and the admin System Health page.
 */
import os from "node:os";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";

// Event-loop delay histogram: how long callbacks wait before the single
// JavaScript thread runs them. High values mean something blocks the loop.
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const ms = nanoseconds => Math.round((nanoseconds / 1e6) * 10) / 10;
const mb = bytes => Math.round(bytes / 1048576);

export function eventLoopDelay() {
    return { mean: ms(loopDelay.mean), p99: ms(loopDelay.percentile(99)), max: ms(loopDelay.max) };
}

/** Snapshot built from `process`, `os` and `performance` (all Node globals/core modules). */
export function runtimeSnapshot() {
    const memory = process.memoryUsage();
    const cpu = process.cpuUsage();
    return {
        node: process.version,
        v8: process.versions.v8,
        platform: `${process.platform} ${process.arch}`,
        pid: process.pid,
        environment: process.env.NODE_ENV ?? "development",
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: { rss: mb(memory.rss), heapUsed: mb(memory.heapUsed), heapTotal: mb(memory.heapTotal), external: mb(memory.external) },
        cpuMs: { user: Math.round(cpu.user / 1000), system: Math.round(cpu.system / 1000) },
        eventLoopDelayMs: eventLoopDelay(),
        eventLoopUtilization: Math.round(performance.eventLoopUtilization().utilization * 1000) / 10,
        activeResources: process.getActiveResourcesInfo().reduce((counts, type) => ({ ...counts, [type]: (counts[type] ?? 0) + 1 }), {}),
        host: {
            hostname: os.hostname(),
            cpus: os.cpus().length,
            totalMemoryMb: mb(os.totalmem()),
            freeMemoryMb: mb(os.freemem()),
            loadAverage: os.loadavg().map(value => Math.round(value * 100) / 100)
        }
    };
}

/**
 * Runs a real experiment on the event loop and reports the order in which
 * callbacks actually fired: synchronous code, then process.nextTick, then
 * promise microtasks, then the timer / setImmediate.
 *
 * The experiment starts from a fresh macrotask (setImmediate) on purpose.
 * A request handler is an async function, i.e. it is already running
 * inside the microtask queue; started from there, the remaining promise
 * jobs are drained BEFORE the nextTick queue, which would hide the
 * textbook order. (Found by this project's tests.)
 */
export function eventLoopExperiment() {
    return new Promise(resolve => setImmediate(() => runExperiment(resolve)));
}

function runExperiment(resolve) {
    {
        const order = [];
        setTimeout(() => order.push("setTimeout (timers phase)"), 0);
        setImmediate(() => {
            order.push("setImmediate (check phase)");
            // Give the timer a chance if it has not run yet, then report.
            setTimeout(() => resolve(order), 5);
        });
        Promise.resolve().then(() => order.push("Promise.then (microtask)"));
        process.nextTick(() => order.push("process.nextTick (next-tick queue)"));
        order.push("synchronous code");
    }
}
