import { Router } from 'express';
import { getEmployees, getEmployeeById, createEmployee, updateEmployee, deleteEmployee } from '../controllers/employeeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { employeeValidation } from '../validators/employeeValidator.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(authorizeRoles('admin', 'manager', 'staff'), getEmployees)
  .post(authorizeRoles('admin', 'manager'), employeeValidation, validateRequest, createEmployee);

router
  .route('/:id')
  .get(authorizeRoles('admin', 'manager', 'staff'), getEmployeeById)
  .put(authorizeRoles('admin', 'manager'), employeeValidation, validateRequest, updateEmployee)
  .delete(authorizeRoles('admin'), deleteEmployee);

export default router;
