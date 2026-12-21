import { find, countDocuments, findById } from '../models/Purchase.js';
import purchaseService from '../services/purchaseService.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getPurchases = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['purchaseDate', 'createdAt', 'totalAmount', 'paidAmount', 'status', 'paymentStatus'],
    'purchaseDate'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { purchaseNumber: regex },
      { supplierName: regex },
      { supplierEmail: regex },
      { 'items.productName': regex },
    ];
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;

  const [purchases, total] = await Promise.all([
    find(filter)
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    countDocuments(filter),
  ]);

  return success(
    res,
    200,
    'Purchases retrieved successfully',
    purchases,
    buildPaginationMeta(total, page, limit)
  );
});

const getPurchaseById = asyncHandler(async (req, res) => {
  const purchase = await findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('items.product', 'name sku unit');
  if (!purchase) {
    return error(res, 404, 'Purchase order not found');
  }
  return success(res, 200, 'Purchase retrieved successfully', purchase);
});

const createPurchase = asyncHandler(async (req, res) => {
  const { purchase, deduplicated } = await purchaseService.createPurchase(req.body, req.user._id);
  const statusCode = deduplicated ? 200 : 201;
  const message = deduplicated
    ? 'Duplicate submission detected; returned existing purchase'
    : 'Purchase order recorded successfully';
  return success(res, statusCode, message, purchase);
});

const updatePurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.updatePurchase(req.params.id, req.body, req.user._id);
  return success(res, 200, 'Purchase order updated successfully', purchase);
});

const deletePurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.deletePurchase(req.params.id);
  return success(res, 200, 'Purchase order deleted successfully', { id: purchase._id });
});

export { getPurchases, getPurchaseById, createPurchase, updatePurchase, deletePurchase };
export default {
  getPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchase,
  deletePurchase,
};
