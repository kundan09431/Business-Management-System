import { find, countDocuments, findById, create, findByIdAndUpdate, findByIdAndDelete } from '../models/Employee.js';
import { success, error } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex } from '../utils/queryFeatures.js';


const getEmployees = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['createdAt', 'name', 'department', 'salary', 'joiningDate', 'status'],
    'createdAt'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { name: regex },
      { email: regex },
      { employeeId: regex },
      { designation: regex },
      { phone: regex },
    ];
  }
  if (req.query.department) filter.department = req.query.department;
  if (req.query.status) filter.status = req.query.status;

  const [employees, total] = await Promise.all([
    find(filter).sort(sort).skip(skip).limit(limit),
    countDocuments(filter),
  ]);

  return success(
    res,
    200,
    'Employees retrieved successfully',
    employees,
    buildPaginationMeta(total, page, limit)
  );
});

const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await findById(req.params.id);
  if (!employee) {
    return error(res, 404, 'Employee not found');
  }
  return success(res, 200, 'Employee retrieved successfully', employee);
});

const createEmployee = asyncHandler(async (req, res) => {
  const employee = await create(req.body);
  return success(res, 201, 'Employee created successfully', employee);
});

const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!employee) {
    return error(res, 404, 'Employee not found');
  }
  return success(res, 200, 'Employee updated successfully', employee);
});

const deleteEmployee = asyncHandler(async (req, res) => {
  const employee = await findByIdAndDelete(req.params.id);
  if (!employee) {
    return error(res, 404, 'Employee not found');
  }
  return success(res, 200, 'Employee deleted successfully', { id: employee._id });
});

export { getEmployees, getEmployeeById, createEmployee, updateEmployee, deleteEmployee };
export default {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
