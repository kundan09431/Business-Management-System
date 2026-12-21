import { Schema, model } from 'mongoose';

const transactionSchema = new Schema(
  {
    transactionId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense', 'refund', 'adjustment'],
      required: [true, 'Transaction type is required'],
    },
    category: {
      type: String,
      enum: ['sale', 'purchase', 'salary', 'utilities', 'rent', 'marketing', 'maintenance', 'refund', 'other'],
      default: 'other',
    },
    amount: {
      type: Number,
      required: [true, 'Transaction amount is required'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer', 'upi', 'credit', 'other'],
      default: 'bank_transfer',
    },
    status: {
      type: String,
      enum: ['completed', 'pending', 'failed', 'reversed'],
      default: 'completed',
    },
    referenceType: {
      type: String,
      enum: ['Sale', 'Purchase', 'Employee', 'Manual'],
      default: 'Manual',
    },
    referenceId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Transaction description is required'],
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    transactionDate: {
      type: Date,
      default: Date.now,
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

transactionSchema.index({ type: 1, status: 1, transactionDate: -1 });
transactionSchema.index({ referenceType: 1, referenceId: 1 });
transactionSchema.index({ description: 'text', transactionId: 'text', referenceNumber: 'text' });

// Protect against duplicate automated transactions for the same reference document + type
transactionSchema.index(
  { referenceType: 1, referenceId: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { referenceId: { $type: 'objectId' } },
  }
);

transactionSchema.pre('validate', function (next) {
  if (!this.transactionId) {
    const d = new Date();
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.transactionId = `TXN-${ymd}-${rand}`;
  }
  next();
});

const Transaction = model('Transaction', transactionSchema);

export const find = (...args) => Transaction.find(...args);
export const findById = (...args) => Transaction.findById(...args);
export const findOne = (...args) => Transaction.findOne(...args);
export const findByIdAndUpdate = (...args) => Transaction.findByIdAndUpdate(...args);
export const findByIdAndDelete = (...args) => Transaction.findByIdAndDelete(...args);
export const findOneAndUpdate = (...args) => Transaction.findOneAndUpdate(...args);
export const countDocuments = (...args) => Transaction.countDocuments(...args);
export const aggregate = (...args) => Transaction.aggregate(...args);
export const create = (...args) => Transaction.create(...args);
export const updateMany = (...args) => Transaction.updateMany(...args);
export const deleteMany = (...args) => Transaction.deleteMany(...args);
export const insertMany = (...args) => Transaction.insertMany(...args);

export default Transaction;
