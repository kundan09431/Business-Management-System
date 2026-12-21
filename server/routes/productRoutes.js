import { Router } from 'express';
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { productValidation } from '../validators/catalogValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getProducts)
  .post(authorizeRoles('admin', 'manager'), productValidation, validateRequest, createProduct);

router
  .route('/:id')
  .get(getProductById)
  .put(authorizeRoles('admin', 'manager'), productValidation, validateRequest, updateProduct)
  .delete(authorizeRoles('admin'), deleteProduct);

export default router;
