import { find, countDocuments, aggregate, findById, findOne, create, findByIdAndUpdate, findByIdAndDelete } from '../models/Transaction.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getTransactions = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['transactionDate', 'createdAt', 'amount', 'type', 'category', 'status'],
    'transactionDate'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { transactionId: regex },
      { referenceNumber: regex },
      { description: regex },
    ];
  }
  if (req.query.type) filter.type = req.query.type;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentMethod) filter.paymentMethod = req.query.paymentMethod;
  if (req.query.startDate || req.query.endDate) {
    filter.transactionDate = {};
    if (req.query.startDate) filter.transactionDate.$gte = new Date(req.query.startDate);
    if (req.query.endDate) filter.transactionDate.$lte = new Date(req.query.endDate);
  }

  const [transactions, total, totalsAgg] = await Promise.all([
    find(filter)
      .populate('performedBy', 'name email role')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    countDocuments(filter),
    aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const summary = { income: 0, expense: 0, refund: 0, adjustment: 0 };
  for (const row of totalsAgg) {
    summary[row._id] = row.totalAmount;
  }
  summary.netCashFlow = summary.income - summary.expense - summary.refund;

  return success(
    res,
    200,
    'Transactions retrieved successfully',
    { transactions, summary },
    buildPaginationMeta(total, page, limit)
  );
});

const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await findById(req.params.id).populate(
    'performedBy',
    'name email role'
  );
  if (!transaction) {
    return error(res, 404, 'Transaction not found');
  }
  return success(res, 200, 'Transaction retrieved successfully', transaction);
});

const createTransaction = asyncHandler(async (req, res) => {
  const { idempotencyKey } = req.body;
  if (idempotencyKey) {
    const existing = await findOne({ idempotencyKey }).populate(
      'performedBy',
      'name email role'
    );
    if (existing) {
      return success(res, 200, 'Existing transaction returned', existing);
    }
  }

  const payload = {
    ...req.body,
    referenceType: 'Manual',
    referenceId: null,
    performedBy: req.user._id,
  };

  const transaction = await create(payload);
  const populated = await transaction.populate('performedBy', 'name email role');
  return success(res, 201, 'Transaction recorded successfully', populated);
});

const updateTransaction = asyncHandler(async (req, res) => {
  const existing = await findById(req.params.id);
  if (!existing) {
    return error(res, 404, 'Transaction not found');
  }

  const allowedUpdates = {
    description: req.body.description ?? existing.description,
    status: req.body.status ?? existing.status,
    paymentMethod: req.body.paymentMethod ?? existing.paymentMethod,
    category: req.body.category ?? existing.category,
    transactionDate: req.body.transactionDate ?? existing.transactionDate,
  };

  // Preserve financial integrity for auto-linked Sale/Purchase transactions
  if (existing.referenceType === 'Manual') {
    if (req.body.type) allowedUpdates.type = req.body.type;
    if (req.body.amount !== undefined) allowedUpdates.amount = req.body.amount;
  }

  const updated = await findByIdAndUpdate(req.params.id, allowedUpdates, {
    new: true,
    runValidators: true,
  }).populate('performedBy', 'name email role');

  return success(res, 200, 'Transaction updated successfully', updated);
});

const deleteTransaction = asyncHandler(async (req, res) => {
  const transaction = await findById(req.params.id);
  if (!transaction) {
    return error(res, 404, 'Transaction not found');
  }
  if (transaction.referenceType !== 'Manual') {
    return error(
      res,
      400,
      `This transaction is linked to ${transaction.referenceType} (${transaction.referenceNumber}). Manage it from the ${transaction.referenceType} module to keep ledger consistent.`
    );
  }
  await findByIdAndDelete(req.params.id);
  return success(res, 200, 'Transaction deleted successfully', { id: transaction._id });
});

export { getTransactions, getTransactionById, createTransaction, updateTransaction, deleteTransaction };
export default {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
