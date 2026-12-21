import { find, countDocuments, findById, create, findByIdAndUpdate, findByIdAndDelete } from '../models/Product.js';
import { findById as _findById } from '../models/Category.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['createdAt', 'name', 'sku', 'sellingPrice', 'costPrice', 'stock', 'status'],
    'createdAt'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { supplier: regex }, { description: regex }];
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.lowStock === 'true') {
    filter.$expr = { $lte: ['$stock', '$minStockLevel'] };
  }

  const [products, total] = await Promise.all([
    find(filter).populate('category', 'name slug').sort(sort).skip(skip).limit(limit),
    countDocuments(filter),
  ]);

  return success(
    res,
    200,
    'Products retrieved successfully',
    products,
    buildPaginationMeta(total, page, limit)
  );
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await findById(req.params.id).populate('category', 'name slug');
  if (!product) {
    return error(res, 404, 'Product not found');
  }
  return success(res, 200, 'Product retrieved successfully', product);
});

const createProduct = asyncHandler(async (req, res) => {
  const category = await _findById(req.body.category);
  if (!category) {
    return error(res, 404, 'Selected category does not exist');
  }
  const product = await create(req.body);
  const populated = await product.populate('category', 'name slug');
  return success(res, 201, 'Product created successfully', populated);
});

const updateProduct = asyncHandler(async (req, res) => {
  if (req.body.category) {
    const category = await _findById(req.body.category);
    if (!category) {
      return error(res, 404, 'Selected category does not exist');
    }
  }

  const product = await findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('category', 'name slug');

  if (!product) {
    return error(res, 404, 'Product not found');
  }
  return success(res, 200, 'Product updated successfully', product);
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findByIdAndDelete(req.params.id);
  if (!product) {
    return error(res, 404, 'Product not found');
  }
  return success(res, 200, 'Product deleted successfully', { id: product._id });
});

export { getProducts, getProductById, createProduct, updateProduct, deleteProduct };
export default {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
