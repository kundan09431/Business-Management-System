import { body } from 'express-validator';

const createSaleValidation = [
  body('customer').isMongoId().withMessage('Valid customer ID is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one sale item is required'),
  body('items.*.product').isMongoId().withMessage('Each item must reference a valid product'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Item quantity must be at least 1'),
  body('items.*.unitPrice').optional().isFloat({ min: 0 }).withMessage('Unit price must be >= 0'),
  body('taxRate').optional().isFloat({ min: 0, max: 100 }).withMessage('Tax rate must be 0-100'),
  body('discount').optional().isFloat({ min: 0 }).withMessage('Discount must be >= 0'),
  body('paidAmount').optional().isFloat({ min: 0 }).withMessage('Paid amount must be >= 0'),
  body('paymentMethod')
    .optional()
    .isIn(['cash', 'card', 'bank_transfer', 'upi', 'credit'])
    .withMessage('Invalid payment method'),
];

const createPurchaseValidation = [
  body('supplierName').trim().notEmpty().withMessage('Supplier name is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one purchase item is required'),
  body('items.*.product').isMongoId().withMessage('Each item must reference a valid product'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Item quantity must be at least 1'),
  body('items.*.unitCost').optional().isFloat({ min: 0 }).withMessage('Unit cost must be >= 0'),
  body('taxRate').optional().isFloat({ min: 0, max: 100 }).withMessage('Tax rate must be 0-100'),
  body('shippingCost').optional().isFloat({ min: 0 }).withMessage('Shipping cost must be >= 0'),
  body('paidAmount').optional().isFloat({ min: 0 }).withMessage('Paid amount must be >= 0'),
  body('status')
    .optional()
    .isIn(['received', 'pending', 'cancelled'])
    .withMessage('Invalid purchase status'),
];

const transactionValidation = [
  body('type')
    .isIn(['income', 'expense', 'refund', 'adjustment'])
    .withMessage('Invalid transaction type'),
  body('category')
    .optional()
    .isIn(['sale', 'purchase', 'salary', 'utilities', 'rent', 'marketing', 'maintenance', 'refund', 'other'])
    .withMessage('Invalid transaction category'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than 0'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('paymentMethod')
    .optional()
    .isIn(['cash', 'card', 'bank_transfer', 'upi', 'credit', 'other'])
    .withMessage('Invalid payment method'),
  body('status')
    .optional()
    .isIn(['completed', 'pending', 'failed', 'reversed'])
    .withMessage('Invalid transaction status'),
];

export { createSaleValidation, createPurchaseValidation, transactionValidation };
export default { createSaleValidation, createPurchaseValidation, transactionValidation };
