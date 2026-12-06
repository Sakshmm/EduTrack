/**
 * Builds the Express application without starting it, so tests can import
 * the app and drive it in-process (e.g. with Supertest).
 *
 * Middleware order matters:
 *   request id → security headers → CORS → body parsers → access log
 *   → API routes → API 404 → legacy pages/static → error handler
 */
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { requestId, httpLogger } from "./middleware/requestLogger.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandler.js";
import apiRoutes from "./routes/api.js";
import pageRoutes from "./routes/pages.js";
import { registerNotificationListeners } from "./events/notificationListeners.js";

export function createApp() {
    registerNotificationListeners();

    const app = express();

    app.disable("x-powered-by");
    // Behind Docker/NGINX/a cloud load balancer, trust the first proxy so
    // req.ip (used by the rate limiter) is the real client address.
    if (env.isProduction) app.set("trust proxy", 1);

    app.use(requestId);

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                // The legacy pages use inline <script>/<style>, inline onclick
                // handlers, and load Lucide, Chart.js and Google Fonts from CDNs.
                "script-src": ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://cdn.jsdelivr.net"],
                "script-src-attr": ["'unsafe-inline'"],
                "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
                "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
                "img-src": ["'self'", "data:", "blob:"],
                "connect-src": ["'self'", "https://dummyjson.com"],
                // The React dev app embeds the legacy dashboards in an iframe.
                "frame-ancestors": ["'self'", env.CLIENT_ORIGIN]
            }
        },
        // Superseded by the frame-ancestors directive above; X-Frame-Options
        // cannot express "self plus one other origin".
        frameguard: false
    }));

    app.use("/api", cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
    app.use(express.json({ limit: "100kb" }));
    app.use(express.urlencoded({ extended: true, limit: "100kb" }));
    app.use(cookieParser());
    app.use(httpLogger);

    app.use(["/api/v1", "/api"], apiRoutes);
    app.use("/api", apiNotFound);

    app.use(pageRoutes);

    app.use(errorHandler);
    return app;
}
