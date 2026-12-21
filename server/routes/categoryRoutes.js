import { Router } from 'express';
import { getCategories, getCategoryById, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { categoryValidation } from '../validators/catalogValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getCategories)
  .post(authorizeRoles('admin', 'manager'), categoryValidation, validateRequest, createCategory);

router
  .route('/:id')
  .get(getCategoryById)
  .put(authorizeRoles('admin', 'manager'), categoryValidation, validateRequest, updateCategory)
  .delete(authorizeRoles('admin'), deleteCategory);

export default router;
