import { Router } from 'express';
import { getSales, getSaleById, createSale, updateSale, deleteSale } from '../controllers/salesController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { createSaleValidation } from '../validators/operationsValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getSales)
  .post(createSaleValidation, validateRequest, createSale);

router
  .route('/:id')
  .get(getSaleById)
  .put(updateSale)
  .delete(authorizeRoles('admin', 'manager'), deleteSale);

export default router;
