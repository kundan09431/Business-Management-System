import jwt from 'jsonwebtoken';
import { findById } from '../models/User.js';
import { error } from '../utils/ApiResponse.js';

/**
 * Verify Bearer JWT token and attach user object to req.user.
 */
export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 401, 'Not authorized. Missing authentication token.');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await findById(decoded.id).select('-password');
    if (!user) {
      return error(res, 401, 'Not authorized. User account no longer exists.');
    }
    if (!user.isActive) {
      return error(res, 403, 'Your account has been deactivated. Contact an administrator.');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 401, 'Session expired. Please log in again.');
    }
    return error(res, 401, 'Invalid authentication token.');
  }
};

export default { protect };
