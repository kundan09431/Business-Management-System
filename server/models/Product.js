import { Schema, model } from 'mongoose';

const productSchema = new Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },
    costPrice: {
      type: Number,
      required: [true, 'Cost price is required'],
      min: [0, 'Cost price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    minStockLevel: {
      type: Number,
      default: 10,
      min: [0, 'Minimum stock level cannot be negative'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
    },
    supplier: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'discontinued'],
      default: 'active',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual('isLowStock').get(function () {
  return this.stock <= this.minStockLevel;
});

productSchema.index({ name: 'text', sku: 'text', supplier: 'text' });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ stock: 1, minStockLevel: 1 });

const Product = model('Product', productSchema);

export const find = (...args) => Product.find(...args);
export const findById = (...args) => Product.findById(...args);
export const findByIdAndUpdate = (...args) => Product.findByIdAndUpdate(...args);
export const findByIdAndDelete = (...args) => Product.findByIdAndDelete(...args);
export const findOneAndUpdate = (...args) => Product.findOneAndUpdate(...args);
export const countDocuments = (...args) => Product.countDocuments(...args);
export const aggregate = (...args) => Product.aggregate(...args);
export const create = (...args) => Product.create(...args);
export const deleteMany = (...args) => Product.deleteMany(...args);
export const insertMany = (...args) => Product.insertMany(...args);

export default Product;
