/**
 * Ports and env for the microservices integration test. Import after
 * ./env.js and before the harness, so the API is configured to publish to
 * the realtime service. Values are set synchronously (see fakeS3.js).
 */
const base = 30000 + (process.pid % 15000) * 2;

export const PORTS = {
    api: base,
    realtime: base + 1,
    gateway: base + 2,
    deadApi: base + 3,        // registered in the gateway but nothing listens here
    strictGateway: base + 4   // a second gateway with a tiny rate limit
};

export const INTERNAL_API_KEY = "internal-key-for-tests-only-123456";

Object.assign(process.env, {
    REALTIME_URL: `http://127.0.0.1:${PORTS.realtime}`,
    INTERNAL_API_KEY,
    TRUST_PROXY: "loopback" // the gateway runs on 127.0.0.1
});
