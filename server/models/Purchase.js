import { Schema, model } from 'mongoose';

const purchaseItemSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    unitCost: {
      type: Number,
      required: [true, 'Unit cost is required'],
      min: [0, 'Unit cost cannot be negative'],
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const purchaseSchema = new Schema(
  {
    purchaseNumber: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    supplierName: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
    },
    supplierEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    supplierPhone: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: {
      type: [purchaseItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'A purchase must include at least one item',
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    shippingCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer', 'upi', 'credit'],
      default: 'bank_transfer',
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'partial', 'pending', 'cancelled'],
      default: 'paid',
    },
    status: {
      type: String,
      enum: ['received', 'pending', 'cancelled'],
      default: 'received',
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

purchaseSchema.index({ supplierName: 'text', purchaseNumber: 'text' });
purchaseSchema.index({ status: 1, paymentStatus: 1, purchaseDate: -1 });

purchaseSchema.pre('validate', function (next) {
  if (!this.purchaseNumber) {
    const d = new Date();
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.purchaseNumber = `PO-${ymd}-${rand}`;
  }
  next();
});

const Purchase = model('Purchase', purchaseSchema);

export const find = (...args) => Purchase.find(...args);
export const findById = (...args) => Purchase.findById(...args);
export const findOne = (...args) => Purchase.findOne(...args);
export const findByIdAndDelete = (...args) => Purchase.findByIdAndDelete(...args);
export const countDocuments = (...args) => Purchase.countDocuments(...args);
export const aggregate = (...args) => Purchase.aggregate(...args);
export const deleteMany = (...args) => Purchase.deleteMany(...args);
export const insertMany = (...args) => Purchase.insertMany(...args);

export default Purchase;
