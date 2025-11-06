const mongoose = require('mongoose');

const bulkUploadSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  filename: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  totalRecords: {
    type: Number,
    default: 0
  },
  processedRecords: {
    type: Number,
    default: 0
  },
  successfulRecords: {
    type: Number,
    default: 0
  },
  failedRecords: {
    type: Number,
    default: 0
  },
  errors: [{
    row: Number,
    field: String,
    message: String,
    data: mongoose.Schema.Types.Mixed
  }],
  processingStartedAt: {
    type: Date
  },
  processingCompletedAt: {
    type: Date
  },
  reportSent: {
    type: Boolean,
    default: false
  },
  reportSentAt: {
    type: Date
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

// Indexes
bulkUploadSchema.index({ userId: 1 });
bulkUploadSchema.index({ status: 1 });
bulkUploadSchema.index({ createdAt: -1 });
bulkUploadSchema.index({ reportSent: 1 });

// Update updatedAt field before saving
bulkUploadSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Virtual for processing duration
bulkUploadSchema.virtual('processingDuration').get(function() {
  if (this.processingStartedAt && this.processingCompletedAt) {
    return this.processingCompletedAt - this.processingStartedAt;
  }
  return null;
});

// Virtual for success rate
bulkUploadSchema.virtual('successRate').get(function() {
  if (this.totalRecords > 0) {
    return ((this.successfulRecords / this.totalRecords) * 100).toFixed(2);
  }
  return 0;
});

// Ensure virtual fields are serialized
bulkUploadSchema.set('toJSON', {
  virtuals: true
});

module.exports = mongoose.model('BulkUpload', bulkUploadSchema);
