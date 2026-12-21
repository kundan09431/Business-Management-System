import { find, countDocuments, findById, create, findByIdAndDelete } from '../models/Category.js';
import { aggregate, countDocuments as _countDocuments } from '../models/Product.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getCategories = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['createdAt', 'name', 'isActive'],
    'name'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { description: regex }];
  }
  if (req.query.isActive === 'true') filter.isActive = true;
  if (req.query.isActive === 'false') filter.isActive = false;

  const [categories, total] = await Promise.all([
    find(filter).sort(sort).skip(skip).limit(limit).lean(),
    countDocuments(filter),
  ]);

  // Attach product count per category
  const counts = await aggregate([
    { $group: { _id: '$category', productCount: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.productCount]));

  const enriched = categories.map((cat) => ({
    ...cat,
    productCount: countMap.get(String(cat._id)) || 0,
  }));

  return success(
    res,
    200,
    'Categories retrieved successfully',
    enriched,
    buildPaginationMeta(total, page, limit)
  );
});

const getCategoryById = asyncHandler(async (req, res) => {
  const category = await findById(req.params.id);
  if (!category) {
    return error(res, 404, 'Category not found');
  }
  return success(res, 200, 'Category retrieved successfully', category);
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await create(req.body);
  return success(res, 201, 'Category created successfully', category);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await findById(req.params.id);
  if (!category) {
    return error(res, 404, 'Category not found');
  }
  Object.assign(category, req.body);
  await category.save();
  return success(res, 200, 'Category updated successfully', category);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const linkedProducts = await _countDocuments({ category: req.params.id });
  if (linkedProducts > 0) {
    return error(
      res,
      400,
      `Cannot delete category linked to ${linkedProducts} product(s). Reassign products first.`
    );
  }
  const category = await findByIdAndDelete(req.params.id);
  if (!category) {
    return error(res, 404, 'Category not found');
  }
  return success(res, 200, 'Category deleted successfully', { id: category._id });
});

export { getCategories, getCategoryById, createCategory, updateCategory, deleteCategory };
export default {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
