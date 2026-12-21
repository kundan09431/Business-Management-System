import { findOne, countDocuments, create, find, findById } from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { error, success } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await findOne({ email });
  if (existing) {
    return error(res, 409, 'An account with this email already exists');
  }

  // First registered user becomes admin if no admin exists yet; otherwise default to requested role or 'staff'
  const userCount = await countDocuments();
  const assignedRole = userCount === 0 ? 'admin' : role || 'staff';

  const user = await create({
    name,
    email,
    password,
    role: assignedRole,
    lastLogin: new Date(),
  });

  const token = generateToken(user);

  return success(res, 201, 'Registration successful', {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

/**
 * @desc    Login user and return JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await findOne({ email }).select('+password');
  if (!user) {
    return error(res, 401, 'Invalid email or password');
  }

  if (!user.isActive) {
    return error(res, 403, 'Account is deactivated. Contact an administrator.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return error(res, 401, 'Invalid email or password');
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = generateToken(user);

  return success(res, 200, 'Login successful', {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      lastLogin: user.lastLogin,
    },
  });
});

/**
 * @desc    Get current authenticated user
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  return success(res, 200, 'Profile fetched', {
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      isActive: req.user.isActive,
      lastLogin: req.user.lastLogin,
      createdAt: req.user.createdAt,
    },
  });
});

/**
 * @desc    List users (for Admin role management)
 * @route   GET /api/auth/users
 * @access  Private/Admin
 */
const getUsers = asyncHandler(async (req, res) => {
  const users = await find().select('-password').sort({ createdAt: -1 });
  return success(res, 200, 'Users retrieved', users);
});

/**
 * @desc    Update user role or active status
 * @route   PUT /api/auth/users/:id
 * @access  Private/Admin
 */
const updateUserRole = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;
  const user = await findById(req.params.id).select('-password');
  if (!user) {
    return error(res, 404, 'User not found');
  }
  if (role && ['admin', 'manager', 'staff'].includes(role)) {
    user.role = role;
  }
  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
  }
  await user.save();
  return success(res, 200, 'User updated', user);
});

export { register, login, getMe, getUsers, updateUserRole };
export default { register, login, getMe, getUsers, updateUserRole };
