import { body } from 'express-validator';

const categoryValidation = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ max: 80 }),
  body('description').optional().trim().isLength({ max: 300 }),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
];

const productValidation = [
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('category').isMongoId().withMessage('Valid category ID is required'),
  body('costPrice').isFloat({ min: 0 }).withMessage('Cost price must be non-negative'),
  body('sellingPrice').isFloat({ min: 0 }).withMessage('Selling price must be non-negative'),
  body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('minStockLevel')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock level must be a non-negative integer'),
  body('status')
    .optional()
    .isIn(['active', 'inactive', 'discontinued'])
    .withMessage('Invalid product status'),
];

export { categoryValidation, productValidation };
export default { categoryValidation, productValidation };
