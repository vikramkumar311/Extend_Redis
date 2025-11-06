const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  author: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  isbn: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    match: [/^(?:\d{9}[\dX]|\d{13})$/, 'Please enter a valid ISBN']
  },
  publishedYear: {
    type: Number,
    required: true,
    min: 1000,
    max: new Date().getFullYear()
  },
  genre: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  stock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  publisher: {
    type: String,
    trim: true,
    maxlength: 100
  },
  language: {
    type: String,
    trim: true,
    maxlength: 50,
    default: 'English'
  },
  pages: {
    type: Number,
    min: 1
  },
  format: {
    type: String,
    enum: ['hardcover', 'paperback', 'ebook', 'audiobook'],
    default: 'paperback'
  },
  rating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes for better query performance
bookSchema.index({ title: 'text', author: 'text', description: 'text' });
bookSchema.index({ genre: 1 });
bookSchema.index({ author: 1 });
bookSchema.index({ publishedYear: 1 });
bookSchema.index({ price: 1 });
bookSchema.index({ createdBy: 1 });
bookSchema.index({ isbn: 1 }, { unique: true });

// Update updatedAt field before saving
bookSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Virtual for book age
bookSchema.virtual('age').get(function() {
  return new Date().getFullYear() - this.publishedYear;
});

// Ensure virtual fields are serialized
bookSchema.set('toJSON', {
  virtuals: true
});

module.exports = mongoose.model('Book', bookSchema);
