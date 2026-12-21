import { body } from 'express-validator';

const customerValidation = [
  body('name').trim().notEmpty().withMessage('Customer name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('customerType')
    .optional()
    .isIn(['retail', 'wholesale', 'corporate'])
    .withMessage('Invalid customer type'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid customer status'),
];

export { customerValidation };
export default { customerValidation };
