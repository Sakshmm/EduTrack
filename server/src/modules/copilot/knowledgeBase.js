/**
 * Curated explanations and quiz questions used by the DEMO provider.
 * Written by hand for the course syllabus; nothing here is generated.
 */
export const TOPICS = [
    {
        id: "event-loop", title: "The Node.js event loop", keywords: ["event loop", "eventloop", "libuv", "non-blocking", "microtask", "settimeout", "setimmediate"],
        explanation: "Node.js runs your JavaScript on a single thread. Slow work (file, network, timers) is handed to the system or libuv's thread pool, and when it finishes a callback is queued. The event loop repeatedly takes callbacks from its queues in phases: timers → pending callbacks → poll (I/O) → check (setImmediate) → close callbacks. Between every callback it drains the microtask queues (process.nextTick first, then resolved promises). Blocking the thread with heavy synchronous work freezes every request.",
        example: "setTimeout(() => console.log('timeout'));\nsetImmediate(() => console.log('immediate'));\nPromise.resolve().then(() => console.log('promise'));\nprocess.nextTick(() => console.log('nextTick'));\n// nextTick, promise, then timeout/immediate",
        quiz: [
            { question: "Which queue runs first after the current operation completes?", options: ["Timers", "process.nextTick queue", "setImmediate (check)", "Close callbacks"], answer: 1 },
            { question: "What happens if a request handler runs a 5-second synchronous loop?", options: ["Only that request waits", "All requests wait", "Node moves it to a worker automatically", "The loop is skipped"], answer: 1 }
        ]
    },
    {
        id: "promises", title: "Promises and async/await", keywords: ["promise", "async", "await", "then", "callback hell", "promise.all"],
        explanation: "A Promise represents a value that will be available later: pending, then fulfilled or rejected. `.then` and `.catch` register reactions; `async` functions always return a Promise and `await` pauses that function (not the thread) until the Promise settles. Use `Promise.all` to run independent work in parallel and `try/catch` around `await` for errors.",
        example: "const [user, courses] = await Promise.all([\n  User.findById(id),\n  Course.find({ teacherIds: id })\n]);",
        quiz: [
            { question: "What does an async function always return?", options: ["undefined", "A Promise", "The awaited value", "A callback"], answer: 1 },
            { question: "Two independent queries are best awaited with…", options: ["Two sequential awaits", "Promise.all", "setTimeout", "A for loop"], answer: 1 }
        ]
    },
    {
        id: "rest", title: "REST API design", keywords: ["rest", "api design", "http method", "status code", "endpoint", "crud"],
        explanation: "REST models the API as resources addressed by URLs (/courses/:id) and uses HTTP methods for intent: GET reads, POST creates, PUT replaces, PATCH partially updates, DELETE removes. Status codes describe the outcome: 200/201 success, 400 bad input, 401 not signed in, 403 not allowed, 404 not found, 409 conflict. Version the API (/api/v1) so clients do not break.",
        example: "GET    /api/courses?page=2      → 200\nPOST   /api/courses             → 201\nPATCH  /api/courses/:id         → 200\nDELETE /api/courses/:id         → 409 if it still has students",
        quiz: [
            { question: "Which method fits 'change only the due date'?", options: ["PUT", "PATCH", "POST", "GET"], answer: 1 },
            { question: "A signed-in student calls an admin-only route. Status?", options: ["401", "403", "404", "500"], answer: 1 }
        ]
    },
    {
        id: "jwt", title: "JWT authentication", keywords: ["jwt", "json web token", "token", "authentication", "login", "cookie", "bcrypt", "hash"],
        explanation: "On login the server verifies the password against a bcrypt hash, then signs a JSON Web Token containing the user id and role. The client sends the token back on every request; the server verifies the signature with its secret. Storing it in an httpOnly cookie keeps it away from JavaScript (XSS). Passwords are never stored in plain text: bcrypt adds a salt and is deliberately slow.",
        example: "const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });\nres.cookie('token', token, { httpOnly: true, sameSite: 'lax' });",
        quiz: [
            { question: "Why use an httpOnly cookie for the JWT?", options: ["It is faster", "JavaScript cannot read it", "It never expires", "It encrypts the payload"], answer: 1 },
            { question: "Is a JWT payload secret?", options: ["Yes, it is encrypted", "No, it is only signed and can be decoded", "Only in production", "Only with bcrypt"], answer: 1 }
        ]
    },
    {
        id: "middleware", title: "Express middleware", keywords: ["middleware", "express", "next(", "next()", "router", "error handler"],
        explanation: "Middleware are functions (req, res, next) that run in order for matching requests. Each can read or change the request, end the response, or call next() to continue. Typical chain: security headers → body parsing → authentication → validation → controller. An error middleware has four parameters (err, req, res, next) and turns thrown errors into consistent JSON responses.",
        example: "router.post('/assignments',\n  requireAuth,\n  requireRole('teacher'),\n  validate({ body: createAssignmentSchema }),\n  createAssignment);",
        quiz: [
            { question: "How does Express recognise an error-handling middleware?", options: ["Its name", "It has four parameters", "It is registered first", "It returns a Promise"], answer: 1 }
        ]
    },
    {
        id: "mongoose", title: "Mongoose schemas, populate and indexes", keywords: ["mongoose", "schema", "populate", "index", "model", "virtual", "mongodb", "embed", "reference"],
        explanation: "A Mongoose schema defines fields, types and validation for a MongoDB collection. References (ObjectId + ref) link documents and `populate()` replaces the id with the referenced document. Embed data that is small and always read together (a grade inside a submission); reference data that grows without limit (enrollments). Indexes make frequent queries fast; a compound unique index can enforce rules like 'one submission per student per assignment'.",
        example: "submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });\nawait Submission.find({ assignmentId }).populate('studentId', 'name email');",
        quiz: [
            { question: "Enrollments between students and courses should be…", options: ["Embedded in User", "Embedded in Course", "A separate collection", "Stored in a string"], answer: 2 },
            { question: "What does populate() do?", options: ["Creates sample data", "Replaces an id with the referenced document", "Builds an index", "Validates input"], answer: 1 }
        ]
    },
    {
        id: "aggregation", title: "MongoDB aggregation pipelines", keywords: ["aggregate", "aggregation", "pipeline", "$group", "$match", "$lookup", "$unwind"],
        explanation: "An aggregation pipeline transforms documents in stages inside the database: $match filters, $group computes totals or averages per key, $unwind splits arrays into one document per element, $lookup joins another collection, $sort and $project shape the output. It is much cheaper than loading every document into Node to count them.",
        example: "Submission.aggregate([\n  { $match: { assignmentId: { $in: ids } } },\n  { $group: { _id: '$assignmentId', count: { $sum: 1 } } }\n]);",
        quiz: [
            { question: "Which stage computes an average per assignment?", options: ["$match", "$group", "$project", "$limit"], answer: 1 }
        ]
    },
    {
        id: "react-hooks", title: "React hooks (useState, useEffect, useReducer, useContext)", keywords: ["hook", "usestate", "useeffect", "usereducer", "usecontext", "react", "state", "custom hook"],
        explanation: "Hooks let function components keep state and react to changes. useState holds a value; useEffect synchronises with something outside React (fetching, timers, subscriptions) and returns a cleanup; useReducer handles state with several transitions through a pure reducer; useContext reads shared values (like the signed-in user) without passing props through every level. Custom hooks (useFetch) package reusable logic.",
        example: "useEffect(() => {\n  const controller = new AbortController();\n  api.get('/assignments', { signal: controller.signal }).then(setData);\n  return () => controller.abort();\n}, []);",
        quiz: [
            { question: "Where should a data fetch on mount go?", options: ["Directly in render", "useEffect", "useMemo", "A CSS file"], answer: 1 },
            { question: "Which hook avoids prop drilling for the signed-in user?", options: ["useRef", "useContext", "useId", "useLayoutEffect"], answer: 1 }
        ]
    },
    {
        id: "cors", title: "CORS and the Vite proxy", keywords: ["cors", "origin", "proxy", "vite", "same-origin"],
        explanation: "Browsers block JavaScript from reading responses from another origin unless the server allows it with CORS headers. In development the Vite dev server proxies /api to Express, so the browser only talks to one origin. In production you either serve both from one origin or enable CORS for the exact client origin with credentials.",
        example: "app.use('/api', cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));",
        quiz: [{ question: "Who enforces CORS?", options: ["The database", "The browser", "Node.js", "Git"], answer: 1 }]
    },
    {
        id: "streams", title: "Node.js streams and buffers", keywords: ["stream", "buffer", "pipe", "pipeline", "readable", "writable", "chunk"],
        explanation: "Streams process data piece by piece (chunks) instead of loading it all into memory: a Readable produces data, a Writable consumes it, and stream.pipeline connects them while handling errors and backpressure. A Buffer is raw binary data, e.g. the first bytes of an upload, used to check its real file type.",
        example: "await pipeline(Readable.from(csvRows()), res); // stream a CSV export\nbuffer.subarray(0, 5).toString() === '%PDF-'      // check a PDF signature",
        quiz: [{ question: "Why stream a large export instead of building one string?", options: ["Better colours", "Lower, constant memory use", "It is required by HTTP", "It encrypts data"], answer: 1 }]
    },
    {
        id: "docker", title: "Docker and containers", keywords: ["docker", "container", "dockerfile", "compose", "image"],
        explanation: "A Docker image packages your app with its runtime and dependencies; a container is a running instance. A Dockerfile lists the build steps; Docker Compose starts several containers (API, MongoDB, Redis) with one command and a shared network where services find each other by name.",
        example: "docker compose up --build   # api + mongo + redis",
        quiz: [{ question: "Which file starts several services together?", options: ["Dockerfile", "docker-compose.yml", "package.json", ".env"], answer: 1 }]
    },
    {
        id: "redis", title: "Caching with Redis", keywords: ["redis", "cache", "caching", "ttl"],
        explanation: "A cache keeps the result of an expensive computation for a short time (TTL) so repeated requests are fast. Redis is an in-memory key-value store shared by every server instance. Cache what is read often and changes rarely, and invalidate or expire it when the data changes.",
        example: "const cached = await cache.get(key);\nif (cached) return cached;\nconst result = await computeOverview();\nawait cache.set(key, result, 60);",
        quiz: [{ question: "What does TTL control?", options: ["Encryption", "How long a cached value lives", "Request size", "Log level"], answer: 1 }]
    }
];

export function findTopic(text) {
    const needle = text.toLowerCase();
    let best = null;
    for (const topic of TOPICS) {
        const hits = topic.keywords.filter(keyword => needle.includes(keyword)).length
            + (needle.includes(topic.title.toLowerCase()) ? 2 : 0);
        if (hits && (!best || hits > best.hits)) best = { topic, hits };
    }
    return best?.topic ?? null;
}
