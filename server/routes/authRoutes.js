import { Router } from 'express';
import { register, login, getMe, getUsers, updateUserRole } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { registerValidation, loginValidation } from '../validators/authValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.post('/register', registerValidation, validateRequest, register);
router.post('/login', loginValidation, validateRequest, login);
router.get('/me', protect, getMe);
router.get('/users', protect, authorizeRoles('admin'), getUsers);
router.put('/users/:id', protect, authorizeRoles('admin'), updateUserRole);

export default router;
