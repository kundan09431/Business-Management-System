import { body } from 'express-validator';

const employeeValidation = [
  body('name').trim().notEmpty().withMessage('Employee name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('department')
    .isIn(['Executive', 'Sales', 'Operations', 'Inventory', 'Finance', 'HR', 'IT', 'Support'])
    .withMessage('Invalid department'),
  body('designation').trim().notEmpty().withMessage('Designation is required'),
  body('salary').isFloat({ min: 0 }).withMessage('Salary must be a non-negative number'),
  body('status')
    .optional()
    .isIn(['active', 'on_leave', 'terminated'])
    .withMessage('Invalid employee status'),
];

export { employeeValidation };
export default { employeeValidation };
