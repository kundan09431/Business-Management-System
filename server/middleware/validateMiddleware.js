import { validationResult } from 'express-validator';
import { error } from '../utils/ApiResponse.js';

/**
 * Evaluate express-validator rules and return 400 with field errors on failure.
 */
export const validateRequest = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((item) => ({
      field: item.path || item.param,
      message: item.msg,
    }));
    return error(res, 400, errors[0]?.message || 'Validation failed', errors);
  }
  next();
};

export default { validateRequest };
