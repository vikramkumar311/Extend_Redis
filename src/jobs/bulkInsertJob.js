const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const csvParser = require('csv-parser');
const mongoose = require('mongoose');

const Book = require('../models/Book');
const BulkUpload = require('../models/BulkUpload');
const User = require('../models/User');
const redisService = require('../utils/redisService');
const logger = require('../utils/logger');

class BulkInsertionJob {
  constructor() {
    this.isRunning = false;
    this.startCronJob();
  }

  startCronJob() {
    // Run every 5 minutes - check for pending bulk uploads
    const cronExpression = process.env.BULK_INSERT_CRON || '0 */5 * * * *';
    
    cron.schedule(cronExpression, async () => {
      if (this.isRunning) {
        logger.info('Bulk insertion job is already running, skipping...');
        return;
      }

      try {
        this.isRunning = true;
        await this.processPendingUploads();
      } catch (error) {
        logger.error('Error in bulk insertion cron job:', error);
      } finally {
        this.isRunning = false;
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    logger.info(`Bulk insertion cron job started with expression: ${cronExpression}`);
  }

  async processPendingUploads() {
    try {
      // Find pending uploads
      const pendingUploads = await BulkUpload.find({
        status: 'pending'
      }).sort({ createdAt: 1 }).limit(5); // Process max 5 at a time

      if (pendingUploads.length === 0) {
        logger.info('No pending bulk uploads found');
        return;
      }

      logger.info(`Found ${pendingUploads.length} pending uploads to process`);

      // Process each upload
      for (const upload of pendingUploads) {
        try {
          await this.processUpload(upload);
        } catch (error) {
          logger.error(`Error processing upload ${upload._id}:`, error);
        }
      }
    } catch (error) {
      logger.error('Error fetching pending uploads:', error);
    }
  }

  async processUpload(upload) {
    const startTime = new Date();
    
    try {
      // Update status to processing
      upload.status = 'processing';
      upload.processingStartedAt = startTime;
      await upload.save();

      logger.info(`Started processing upload: ${upload._id} for user: ${upload.userId}`);

      // Get user info
      const user = await User.findById(upload.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Process CSV file
      const filePath = path.join('uploads', upload.filename);
      
      if (!fs.existsSync(filePath)) {
        throw new Error('Upload file not found');
      }

      const result = await this.processCsvFile(filePath, user._id);

      // Update upload record
      upload.status = 'completed';
      upload.processingCompletedAt = new Date();
      upload.totalRecords = result.totalRecords;
      upload.processedRecords = result.processedRecords;
      upload.successfulRecords = result.successfulRecords;
      upload.failedRecords = result.failedRecords;
      upload.errors = result.errors;
      await upload.save();

      // Store status in Redis for report generation
      await redisService.setBulkInsertionStatus(user._id.toString(), {
        uploadId: upload._id.toString(),
        successCount: result.successfulRecords,
        failureCount: result.failedRecords,
        totalRecords: result.totalRecords,
        errors: result.errors,
        filename: upload.originalName,
        userName: user.username,
        userEmail: user.email
      });

      // Clean up file
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      logger.info(`Completed processing upload: ${upload._id}, Success: ${result.successfulRecords}, Failed: ${result.failedRecords}`);

    } catch (error) {
      logger.error(`Failed to process upload ${upload._id}:`, error);
      
      // Update upload status to failed
      upload.status = 'failed';
      upload.processingCompletedAt = new Date();
      upload.errors.push({
        row: 0,
        field: 'system',
        message: error.message,
        data: null
      });
      await upload.save();
    }
  }

  async processCsvFile(filePath, userId) {
    return new Promise((resolve, reject) => {
      const results = {
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
        errors: []
      };

      const books = [];
      let rowNumber = 1; // Start from 1 (header is row 0)

      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('data', (data) => {
          rowNumber++;
          results.totalRecords++;

          try {
            // Validate and transform data
            const bookData = this.validateAndTransformBookData(data, rowNumber);
            
            if (bookData.isValid) {
              books.push({
                ...bookData.data,
                createdBy: userId
              });
            } else {
              results.failedRecords++;
              results.errors.push(...bookData.errors);
            }
          } catch (error) {
            results.failedRecords++;
            results.errors.push({
              row: rowNumber,
              field: 'general',
              message: error.message,
              data: data
            });
          }
        })
        .on('end', async () => {
          try {
            // Bulk insert valid books
            if (books.length > 0) {
              const insertResult = await this.bulkInsertBooks(books);
              results.successfulRecords = insertResult.successCount;
              results.failedRecords += insertResult.failedCount;
              results.errors.push(...insertResult.errors);
            }

            results.processedRecords = results.totalRecords;
            resolve(results);
          } catch (error) {
            reject(error);
          }
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  validateAndTransformBookData(data, rowNumber) {
    const errors = [];
    const transformedData = {};

    // Required fields validation
    const requiredFields = ['title', 'author', 'isbn', 'publishedYear', 'genre', 'price'];
    
    for (const field of requiredFields) {
      if (!data[field] || data[field].trim() === '') {
        errors.push({
          row: rowNumber,
          field: field,
          message: `${field} is required`,
          data: data
        });
      }
    }

    if (errors.length > 0) {
      return { isValid: false, errors };
    }

    try {
      // Transform and validate data
      transformedData.title = data.title.trim();
      transformedData.author = data.author.trim();
      transformedData.genre = data.genre.trim();

      // ISBN validation
      const isbn = data.isbn.trim().replace(/[-\s]/g, '');
      if (!/^(?:\d{9}[\dX]|\d{13})$/.test(isbn)) {
        errors.push({
          row: rowNumber,
          field: 'isbn',
          message: 'Invalid ISBN format',
          data: data.isbn
        });
      } else {
        transformedData.isbn = isbn;
      }

      // Published year validation
      const publishedYear = parseInt(data.publishedYear);
      const currentYear = new Date().getFullYear();
      if (isNaN(publishedYear) || publishedYear < 1000 || publishedYear > currentYear) {
        errors.push({
          row: rowNumber,
          field: 'publishedYear',
          message: `Published year must be between 1000 and ${currentYear}`,
          data: data.publishedYear
        });
      } else {
        transformedData.publishedYear = publishedYear;
      }

      // Price validation
      const price = parseFloat(data.price);
      if (isNaN(price) || price < 0) {
        errors.push({
          row: rowNumber,
          field: 'price',
          message: 'Price must be a positive number',
          data: data.price
        });
      } else {
        transformedData.price = price;
      }

      // Optional fields
      if (data.description) transformedData.description = data.description.trim();
      if (data.publisher) transformedData.publisher = data.publisher.trim();
      if (data.language) transformedData.language = data.language.trim();

      // Stock validation
      if (data.stock) {
        const stock = parseInt(data.stock);
        if (!isNaN(stock) && stock >= 0) {
          transformedData.stock = stock;
        }
      }

      // Pages validation
      if (data.pages) {
        const pages = parseInt(data.pages);
        if (!isNaN(pages) && pages > 0) {
          transformedData.pages = pages;
        }
      }

      // Format validation
      if (data.format) {
        const format = data.format.toLowerCase().trim();
        if (['hardcover', 'paperback', 'ebook', 'audiobook'].includes(format)) {
          transformedData.format = format;
        }
      }

      // Rating validation
      if (data.rating) {
        const rating = parseFloat(data.rating);
        if (!isNaN(rating) && rating >= 0 && rating <= 5) {
          transformedData.rating = rating;
        }
      }

      if (errors.length > 0) {
        return { isValid: false, errors };
      }

      return { isValid: true, data: transformedData };

    } catch (error) {
      errors.push({
        row: rowNumber,
        field: 'general',
        message: `Data transformation error: ${error.message}`,
        data: data
      });
      return { isValid: false, errors };
    }
  }

  async bulkInsertBooks(books) {
    const result = {
      successCount: 0,
      failedCount: 0,
      errors: []
    };

    // Use MongoDB's insertMany with ordered: false to continue on errors
    try {
      const insertResult = await Book.insertMany(books, { 
        ordered: false,
        rawResult: true 
      });
      
      result.successCount = insertResult.insertedCount || books.length;
      
    } catch (error) {
      if (error.name === 'BulkWriteError') {
        // Handle bulk write errors
        result.successCount = error.result.insertedCount || 0;
        result.failedCount = error.writeErrors ? error.writeErrors.length : 0;
        
        // Process individual errors
        if (error.writeErrors) {
          error.writeErrors.forEach((writeError) => {
            const failedBook = books[writeError.index];
            let errorMessage = 'Unknown error';
            
            if (writeError.code === 11000) {
              errorMessage = 'Duplicate ISBN - book already exists';
            } else if (writeError.errmsg) {
              errorMessage = writeError.errmsg;
            }
            
            result.errors.push({
              row: writeError.index + 2, // +2 for header row and 0-based index
              field: 'isbn',
              message: errorMessage,
              data: failedBook
            });
          });
        }
      } else {
        // Other errors
        result.failedCount = books.length;
        result.errors.push({
          row: 0,
          field: 'bulk_insert',
          message: error.message,
          data: null
        });
      }
    }

    return result;
  }

  // Manual trigger for testing
  async triggerManualProcessing() {
    if (this.isRunning) {
      logger.warn('Bulk insertion job is already running');
      return false;
    }

    try {
      this.isRunning = true;
      await this.processPendingUploads();
      return true;
    } catch (error) {
      logger.error('Error in manual bulk insertion trigger:', error);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }
}

// Initialize Redis connection
(async () => {
  try {
    await redisService.connect();
    logger.info('Redis connected for bulk insertion job');
  } catch (error) {
    logger.error('Failed to connect Redis for bulk insertion job:', error);
  }
})();

// Create and export the job instance
const bulkInsertionJob = new BulkInsertionJob();

module.exports = bulkInsertionJob;
