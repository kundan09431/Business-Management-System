import { Schema, model } from 'mongoose';

const customerSchema = new Schema(
  {
    customerCode: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: [120, 'Name cannot exceed 120 characters'],
    },
    email: {
      type: String,
      required: [true, 'Customer email is required'],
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
    company: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    country: {
      type: String,
      trim: true,
      default: 'USA',
    },
    customerType: {
      type: String,
      enum: ['retail', 'wholesale', 'corporate'],
      default: 'retail',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    totalOrders: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.index({ name: 'text', email: 'text', company: 'text', customerCode: 'text' });
customerSchema.index({ customerType: 1, status: 1 });

customerSchema.pre('validate', function (next) {
  if (!this.customerCode) {
    const random = Math.floor(1000 + Math.random() * 9000);
    const stamp = Date.now().toString().slice(-4);
    this.customerCode = `CUS-${stamp}${random}`.slice(0, 12);
  }
  next();
});

const Customer = model('Customer', customerSchema);

export const find = (...args) => Customer.find(...args);
export const findById = (...args) => Customer.findById(...args);
export const findByIdAndUpdate = (...args) => Customer.findByIdAndUpdate(...args);
export const findByIdAndDelete = (...args) => Customer.findByIdAndDelete(...args);
export const countDocuments = (...args) => Customer.countDocuments(...args);
export const create = (...args) => Customer.create(...args);
export const deleteMany = (...args) => Customer.deleteMany(...args);
export const insertMany = (...args) => Customer.insertMany(...args);

export default Customer;
