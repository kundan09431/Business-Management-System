import { Router } from 'express';
import { getCustomers, getCustomerById, createCustomer, updateCustomer, deleteCustomer } from '../controllers/customerController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { customerValidation } from '../validators/customerValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(getCustomers)
  .post(customerValidation, validateRequest, createCustomer);

router
  .route('/:id')
  .get(getCustomerById)
  .put(customerValidation, validateRequest, updateCustomer)
  .delete(authorizeRoles('admin', 'manager'), deleteCustomer);

export default router;
