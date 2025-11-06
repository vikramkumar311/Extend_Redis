const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const BulkUpload = require('../models/BulkUpload');
const { auth } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = 'uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${req.user._id}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only CSV files
  if (file.mimetype === 'text/csv' || file.originalname.toLowerCase().endsWith('.csv')) {
    cb(null, true);
  } else {
    cb(new Error('Only CSV files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1
  }
});

// Upload CSV file for bulk book insertion
router.post('/upload', auth, upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a CSV file'
      });
    }

    // Create bulk upload record
    const bulkUpload = new BulkUpload({
      userId: req.user._id,
      filename: req.file.filename,
      originalName: req.file.originalname,
      status: 'pending'
    });

    await bulkUpload.save();

    logger.info(`CSV file uploaded for bulk processing: ${req.file.originalname} by user ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'CSV file uploaded successfully. Processing will begin shortly.',
      data: {
        uploadId: bulkUpload._id,
        filename: req.file.originalname,
        status: bulkUpload.status,
        uploadedAt: bulkUpload.createdAt
      }
    });
  } catch (error) {
    // Clean up uploaded file if database save fails
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    logger.error('Bulk upload error:', error);
    
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size too large. Maximum size is 10MB.'
      });
    }

    if (error.message === 'Only CSV files are allowed') {
      return res.status(400).json({
        success: false,
        message: 'Only CSV files are allowed'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error during file upload'
    });
  }
});

// Get bulk upload status
router.get('/status/:uploadId', auth, async (req, res) => {
  try {
    const { uploadId } = req.params;

    const bulkUpload = await BulkUpload.findOne({
      _id: uploadId,
      userId: req.user._id
    });

    if (!bulkUpload) {
      return res.status(404).json({
        success: false,
        message: 'Bulk upload record not found'
      });
    }

    res.json({
      success: true,
      data: {
        uploadId: bulkUpload._id,
        filename: bulkUpload.originalName,
        status: bulkUpload.status,
        totalRecords: bulkUpload.totalRecords,
        processedRecords: bulkUpload.processedRecords,
        successfulRecords: bulkUpload.successfulRecords,
        failedRecords: bulkUpload.failedRecords,
        processingStartedAt: bulkUpload.processingStartedAt,
        processingCompletedAt: bulkUpload.processingCompletedAt,
        processingDuration: bulkUpload.processingDuration,
        successRate: bulkUpload.successRate,
        reportSent: bulkUpload.reportSent,
        reportSentAt: bulkUpload.reportSentAt,
        createdAt: bulkUpload.createdAt,
        updatedAt: bulkUpload.updatedAt,
        errors: bulkUpload.errors.slice(0, 10) // Limit to first 10 errors for API response
      }
    });
  } catch (error) {
    logger.error('Get bulk upload status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching upload status'
    });
  }
});

// Get all bulk uploads for the authenticated user
router.get('/history', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [uploads, total] = await Promise.all([
      BulkUpload.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('-errors') // Exclude errors array for list view
        .lean(),
      BulkUpload.countDocuments({ userId: req.user._id })
    ]);

    res.json({
      success: true,
      data: {
        uploads,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalUploads: total,
          hasNextPage: page < Math.ceil(total / limit),
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    logger.error('Get bulk upload history error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching upload history'
    });
  }
});

// Get detailed errors for a specific upload
router.get('/errors/:uploadId', auth, async (req, res) => {
  try {
    const { uploadId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const bulkUpload = await BulkUpload.findOne({
      _id: uploadId,
      userId: req.user._id
    });

    if (!bulkUpload) {
      return res.status(404).json({
        success: false,
        message: 'Bulk upload record not found'
      });
    }

    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedErrors = bulkUpload.errors.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        uploadId: bulkUpload._id,
        filename: bulkUpload.originalName,
        errors: paginatedErrors,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(bulkUpload.errors.length / limit),
          totalErrors: bulkUpload.errors.length,
          hasNextPage: endIndex < bulkUpload.errors.length,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    logger.error('Get bulk upload errors error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching upload errors'
    });
  }
});

// Delete a bulk upload record
router.delete('/:uploadId', auth, async (req, res) => {
  try {
    const { uploadId } = req.params;

    const bulkUpload = await BulkUpload.findOne({
      _id: uploadId,
      userId: req.user._id
    });

    if (!bulkUpload) {
      return res.status(404).json({
        success: false,
        message: 'Bulk upload record not found'
      });
    }

    // Don't allow deletion of currently processing uploads
    if (bulkUpload.status === 'processing') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete upload that is currently being processed'
      });
    }

    // Delete associated file if it exists
    const filePath = path.join(uploadsDir, bulkUpload.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete the record
    await BulkUpload.findByIdAndDelete(uploadId);

    logger.info(`Bulk upload record deleted: ${uploadId} by user ${req.user.email}`);

    res.json({
      success: true,
      message: 'Bulk upload record deleted successfully'
    });
  } catch (error) {
    logger.error('Delete bulk upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while deleting upload record'
    });
  }
});

// Get sample CSV format
router.get('/sample-csv', auth, (req, res) => {
  try {
    const sampleData = [
      'title,author,isbn,publishedYear,genre,price,description,stock,publisher,language,pages,format,rating',
      'The Great Gatsby,F. Scott Fitzgerald,9780743273565,1925,Fiction,12.99,A classic American novel,50,Scribner,English,180,paperback,4.2',
      'To Kill a Mockingbird,Harper Lee,9780061120084,1960,Fiction,13.99,A gripping tale of racial injustice,30,Harper Perennial Modern Classics,English,376,paperback,4.5',
      '1984,George Orwell,9780451524935,1949,Dystopian Fiction,14.99,A dystopian social science fiction novel,25,Signet Classics,English,328,paperback,4.4'
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="books_sample.csv"');
    res.send(sampleData);
  } catch (error) {
    logger.error('Sample CSV error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while generating sample CSV'
    });
  }
});

module.exports = router;
