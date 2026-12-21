import { Schema, model } from 'mongoose';

const employeeSchema = new Schema(
  {
    employeeId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Employee email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      enum: ['Executive', 'Sales', 'Operations', 'Inventory', 'Finance', 'HR', 'IT', 'Support'],
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },
    salary: {
      type: Number,
      required: [true, 'Salary is required'],
      min: [0, 'Salary cannot be negative'],
    },
    status: {
      type: String,
      enum: ['active', 'on_leave', 'terminated'],
      default: 'active',
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

employeeSchema.index({ name: 'text', email: 'text', employeeId: 'text', designation: 'text' });
employeeSchema.index({ department: 1, status: 1 });

employeeSchema.pre('validate', async function (next) {
  if (!this.employeeId) {
    const random = Math.floor(1000 + Math.random() * 9000);
    const stamp = Date.now().toString().slice(-4);
    this.employeeId = `EMP-${stamp}${random}`.slice(0, 12);
  }
  next();
});

const Employee = model('Employee', employeeSchema);

export const find = (...args) => Employee.find(...args);
export const findById = (...args) => Employee.findById(...args);
export const findByIdAndUpdate = (...args) => Employee.findByIdAndUpdate(...args);
export const findByIdAndDelete = (...args) => Employee.findByIdAndDelete(...args);
export const countDocuments = (...args) => Employee.countDocuments(...args);
export const create = (...args) => Employee.create(...args);
export const deleteMany = (...args) => Employee.deleteMany(...args);
export const insertMany = (...args) => Employee.insertMany(...args);

export default Employee;
