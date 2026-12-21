import { Schema, model } from 'mongoose';

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      maxlength: [80, 'Category name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.index({ name: 'text', description: 'text' });

categorySchema.pre('validate', function (next) {
  if (this.name && (!this.slug || this.isModified('name'))) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  next();
});

const Category = model('Category', categorySchema);

export const find = (...args) => Category.find(...args);
export const findById = (...args) => Category.findById(...args);
export const findByIdAndDelete = (...args) => Category.findByIdAndDelete(...args);
export const countDocuments = (...args) => Category.countDocuments(...args);
export const create = (...args) => Category.create(...args);
export const deleteMany = (...args) => Category.deleteMany(...args);
export const insertMany = (...args) => Category.insertMany(...args);

export default Category;
