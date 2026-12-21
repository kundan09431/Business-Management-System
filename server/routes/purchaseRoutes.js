import { Router } from 'express';
import { getPurchases, getPurchaseById, createPurchase, updatePurchase, deletePurchase } from '../controllers/purchaseController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { createPurchaseValidation } from '../validators/operationsValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getPurchases)
  .post(
    authorizeRoles('admin', 'manager'),
    createPurchaseValidation,
    validateRequest,
    createPurchase
  );

router
  .route('/:id')
  .get(getPurchaseById)
  .put(authorizeRoles('admin', 'manager'), updatePurchase)
  .delete(authorizeRoles('admin'), deletePurchase);

export default router;
