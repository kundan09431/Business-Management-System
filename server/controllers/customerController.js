import { find, countDocuments, findById, create, findByIdAndUpdate, findByIdAndDelete } from '../models/Customer.js';
import { countDocuments as _countDocuments } from '../models/Sale.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getCustomers = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['createdAt', 'name', 'totalSpent', 'totalOrders', 'customerType', 'status'],
    'createdAt'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { name: regex },
      { email: regex },
      { customerCode: regex },
      { company: regex },
      { phone: regex },
      { city: regex },
    ];
  }
  if (req.query.customerType) filter.customerType = req.query.customerType;
  if (req.query.status) filter.status = req.query.status;

  const [customers, total] = await Promise.all([
    find(filter).sort(sort).skip(skip).limit(limit),
    countDocuments(filter),
  ]);

  return success(
    res,
    200,
    'Customers retrieved successfully',
    customers,
    buildPaginationMeta(total, page, limit)
  );
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await findById(req.params.id);
  if (!customer) {
    return error(res, 404, 'Customer not found');
  }
  return success(res, 200, 'Customer retrieved successfully', customer);
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await create(req.body);
  return success(res, 201, 'Customer created successfully', customer);
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!customer) {
    return error(res, 404, 'Customer not found');
  }
  return success(res, 200, 'Customer updated successfully', customer);
});

const deleteCustomer = asyncHandler(async (req, res) => {
  const linkedSales = await _countDocuments({ customer: req.params.id });
  if (linkedSales > 0) {
    return error(
      res,
      400,
      `Cannot delete customer with ${linkedSales} existing sale record(s). Mark as inactive instead.`
    );
  }
  const customer = await findByIdAndDelete(req.params.id);
  if (!customer) {
    return error(res, 404, 'Customer not found');
  }
  return success(res, 200, 'Customer deleted successfully', { id: customer._id });
});

export { getCustomers, getCustomerById, createCustomer, updateCustomer, deleteCustomer };
export default {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
