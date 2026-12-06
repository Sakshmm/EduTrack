import "./helpers/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { anonymous, startTestServer, stopTestServer } from "./helpers/harness.js";
import { endpoints } from "../docs/endpoints.mjs";

before(startTestServer);
after(stopTestServer);

const SAMPLE_ID = "6553f1a2b3c4d5e6f7a8b9c0";

/** Fill path parameters with syntactically valid values. */
const concrete = path => path.replace(":date", "2026-01-15").replace(/:\w+/g, SAMPLE_ID);

describe("API documentation matches the running app", () => {
    for (const item of endpoints.filter(entry => !entry.postmanOnly)) {
        it(`${item.method} ${item.path} exists and enforces its access level`, async () => {
            const res = await anonymous()[item.method.toLowerCase()](`/api${concrete(item.path)}`).send({});

            assert.notEqual(res.status, 404, `${item.method} ${item.path} is documented but not routed (${res.body.message})`);
            if (!item.roles.includes("public")) {
                assert.equal(res.status, 401, `${item.method} ${item.path} must require login`);
            }
        });
    }
});
