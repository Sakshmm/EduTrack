/**
 * An error that is safe to show to the client.
 *
 * Controllers and services throw these; the central error handler turns them
 * into JSON responses with the given status. Any error that is NOT an
 * AppError is treated as unexpected: it is logged and the client only sees a
 * generic 500 message.
 */
export class AppError extends Error {
    constructor(status, message, details) {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.details = details;
    }
}

export const badRequest = (message, details) => new AppError(400, message, details);
export const unauthorized = (message = "Please login first.") => new AppError(401, message);
export const forbidden = (message = "Access denied.") => new AppError(403, message);
export const notFound = (message = "Not found.") => new AppError(404, message);
export const conflict = message => new AppError(409, message);
