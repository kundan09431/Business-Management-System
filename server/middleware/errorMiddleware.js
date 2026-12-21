import { error } from '../utils/ApiResponse.js';

/**
 * Handle 404 routes.
 */
export const notFound = (req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

/**
 * Centralized Express error handler.
 */
export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors || null;

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier for field '${err.path}'`;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.length ? duplicateFields.join(', ') : 'value';
    message = `Duplicate entry: a record with this ${fieldLabel} already exists.`;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  return error(res, statusCode, message, errors);
};

export default { notFound, errorHandler };
