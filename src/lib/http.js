// Small HTTP helpers shared across routers.

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function badRequest(message, details) {
  return new ApiError(400, message, details);
}
export function unauthorized(message = 'unauthorized') {
  return new ApiError(401, message);
}
export function forbidden(message = 'forbidden') {
  return new ApiError(403, message);
}
export function notFound(message = 'not found') {
  return new ApiError(404, message);
}
export function conflict(message = 'conflict') {
  return new ApiError(409, message);
}

// Wraps an async route handler so thrown errors reach the error middleware.
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Express error-handling middleware (must have 4 args).
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // Prisma unique-constraint violation.
  if (err && err.code === 'P2002') {
    return res.status(409).json({ error: 'resource already exists' });
  }
  if (err && err.code === 'P2025') {
    return res.status(404).json({ error: 'not found' });
  }
  console.error(err);
  return res.status(500).json({ error: 'internal server error' });
}
