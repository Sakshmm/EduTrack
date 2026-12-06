/**
 * Application logger (Winston).
 *
 * - development: colourised, human-readable lines
 * - production:  one JSON object per line, ready for a log aggregator
 * - test:        errors only, so test output stays readable
 */
import winston from "winston";
import { env } from "../config/env.js";

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp: time, stack, ...meta }) => {
    const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `${time} ${level} ${stack || message}${extra}`;
});

export const logger = winston.createLogger({
    level: env.isTest ? "error" : env.LOG_LEVEL,
    format: env.isProduction
        ? combine(timestamp(), errors({ stack: true }), json())
        : combine(colorize(), timestamp({ format: "HH:mm:ss" }), errors({ stack: true }), devFormat),
    transports: [new winston.transports.Console()]
});
