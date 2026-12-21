import { find, countDocuments, findById } from '../models/Sale.js';
import { find as _find } from '../models/Customer.js';
import salesService from '../services/salesService.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getSales = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['saleDate', 'createdAt', 'totalAmount', 'paidAmount', 'paymentStatus', 'invoiceNumber'],
    'saleDate'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    const matchingCustomers = await _find({
      $or: [{ name: regex }, { email: regex }],
    }).select('_id');
    const customerIds = matchingCustomers.map((c) => c._id);

    filter.$or = [
      { invoiceNumber: regex },
      { notes: regex },
      { 'items.productName': regex },
      ...(customerIds.length ? [{ customer: { $in: customerIds } }] : []),
    ];
  }
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentMethod) filter.paymentMethod = req.query.paymentMethod;
  if (req.query.startDate || req.query.endDate) {
    filter.saleDate = {};
    if (req.query.startDate) filter.saleDate.$gte = new Date(req.query.startDate);
    if (req.query.endDate) filter.saleDate.$lte = new Date(req.query.endDate);
  }

  const [sales, total] = await Promise.all([
    find(filter)
      .populate('customer', 'name email phone customerCode')
      .populate('soldBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    countDocuments(filter),
  ]);

  return success(
    res,
    200,
    'Sales retrieved successfully',
    sales,
    buildPaginationMeta(total, page, limit)
  );
});

const getSaleById = asyncHandler(async (req, res) => {
  const sale = await findById(req.params.id)
    .populate('customer', 'name email phone company address customerCode')
    .populate('soldBy', 'name email')
    .populate('items.product', 'name sku unit');
  if (!sale) {
    return error(res, 404, 'Sale record not found');
  }
  return success(res, 200, 'Sale retrieved successfully', sale);
});

const createSale = asyncHandler(async (req, res) => {
  const { sale, deduplicated } = await salesService.createSale(req.body, req.user._id);
  const statusCode = deduplicated ? 200 : 201;
  const message = deduplicated
    ? 'Duplicate submission detected; returned existing sale'
    : 'Sale created and inventory updated successfully';
  return success(res, statusCode, message, sale);
});

const updateSale = asyncHandler(async (req, res) => {
  const sale = await salesService.updateSale(req.params.id, req.body, req.user._id);
  return success(res, 200, 'Sale updated successfully', sale);
});

const deleteSale = asyncHandler(async (req, res) => {
  const sale = await salesService.deleteSale(req.params.id);
  return success(res, 200, 'Sale deleted and stock reconciled', { id: sale._id });
});

export { getSales, getSaleById, createSale, updateSale, deleteSale };
export default {
  getSales,
  getSaleById,
  createSale,
  updateSale,
  deleteSale,
};
