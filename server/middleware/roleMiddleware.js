import { error } from '../utils/ApiResponse.js';

/**
 * Restrict route access to specific user roles.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 401, 'Authentication required.');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return error(
        res,
        403,
        `Access denied. Required role: ${allowedRoles.join(' or ')}.`
      );
    }
    next();
  };
};

export default { authorizeRoles };
