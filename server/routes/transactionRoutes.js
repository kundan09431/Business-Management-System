import { Router } from 'express';
import { getTransactions, getTransactionById, createTransaction, updateTransaction, deleteTransaction } from '../controllers/transactionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { transactionValidation } from '../validators/operationsValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getTransactions)
  .post(
    authorizeRoles('admin', 'manager'),
    transactionValidation,
    validateRequest,
    createTransaction
  );

router
  .route('/:id')
  .get(getTransactionById)
  .put(authorizeRoles('admin', 'manager'), updateTransaction)
  .delete(authorizeRoles('admin'), deleteTransaction);

export default router;
