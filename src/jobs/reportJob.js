const cron = require('node-cron');
const mongoose = require('mongoose');

const User = require('../models/User');
const redisService = require('../utils/redisService');
const emailService = require('../utils/emailService');
const pdfService = require('../utils/pdfService');
const logger = require('../utils/logger');

class ReportGenerationJob {
  constructor() {
    this.isRunning = false;
    this.startCronJob();
  }

  startCronJob() {
    // Run every 5 minutes - check for completed bulk insertions and send reports
    const cronExpression = process.env.REPORT_GENERATION_CRON || '*/5 * * * *';
    
    cron.schedule(cronExpression, async () => {
      if (this.isRunning) {
        logger.info('Report generation job is already running, skipping...');
        return;
      }

      try {
        this.isRunning = true;
        await this.processReports();
      } catch (error) {
        logger.error('Error in report generation cron job:', error);
      } finally {
        this.isRunning = false;
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });

    logger.info(`Report generation cron job started with expression: ${cronExpression}`);
  }

  async processReports() {
    try {
      // Get all bulk insertion statuses from Redis
      const bulkStatuses = await redisService.getAllBulkInsertionStatuses();

      if (bulkStatuses.length === 0) {
        logger.info('No bulk insertion statuses found for report generation');
        return;
      }

      logger.info(`Found ${bulkStatuses.length} bulk insertion statuses to process`);

      // Process each status
      for (const status of bulkStatuses) {
        try {
          await this.generateAndSendReport(status);
        } catch (error) {
          logger.error(`Error processing report for user ${status.userId}:`, error);
        }
      }
    } catch (error) {
      logger.error('Error fetching bulk insertion statuses:', error);
    }
  }

  async generateAndSendReport(status) {
    try {
      const {
        userId,
        successCount,
        failureCount,
        totalRecords,
        timestamp,
        uploadId,
        filename,
        userName,
        userEmail,
        errors = []
      } = status;

      logger.info(`Generating report for user: ${userId}, upload: ${uploadId}`);

      // Validate required data
      if (!userEmail) {
        logger.warn(`No email found for user ${userId}, skipping report`);
        return;
      }

      // Get user details if not available in status
      let finalUserName = userName;
      let finalUserEmail = userEmail;

      if (!userName || !userEmail) {
        const user = await User.findById(userId);
        if (!user) {
          logger.warn(`User ${userId} not found, skipping report`);
          return;
        }
        finalUserName = user.username;
        finalUserEmail = user.email;
      }

      // Prepare report data
      const reportData = {
        userId,
        userName: finalUserName,
        userEmail: finalUserEmail,
        successCount: parseInt(successCount) || 0,
        failureCount: parseInt(failureCount) || 0,
        totalRecords: parseInt(totalRecords) || 0,
        timestamp,
        uploadId,
        filename,
        errors: errors || []
      };

      // Generate PDF report
      logger.info(`Generating PDF report for user: ${userId}`);
      const pdfBuffer = await pdfService.generateBulkInsertionReport(reportData);

      // Send email with PDF attachment
      logger.info(`Sending email report to: ${finalUserEmail}`);
      const emailSent = await emailService.sendBulkInsertionReport(
        finalUserEmail,
        reportData,
        pdfBuffer
      );

      if (emailSent) {
        // Delete the status from Redis after successful email send
        await redisService.deleteBulkInsertionStatus(userId);
        logger.info(`Report sent and status deleted for user: ${userId}`);
      } else {
        logger.warn(`Email not sent for user: ${userId}, keeping status in Redis`);
      }

    } catch (error) {
      logger.error(`Failed to generate and send report for user ${status.userId}:`, error);
      
      // Don't delete the status if there was an error - it will be retried
      if (error.message.includes('Email service not configured')) {
        logger.warn('Email service not configured, removing status to prevent retry loop');
        await redisService.deleteBulkInsertionStatus(status.userId);
      }
    }
  }

  // Manual trigger for testing
  async triggerManualProcessing() {
    if (this.isRunning) {
      logger.warn('Report generation job is already running');
      return false;
    }

    try {
      this.isRunning = true;
      await this.processReports();
      return true;
    } catch (error) {
      logger.error('Error in manual report generation trigger:', error);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  // Generate sample report for testing
  async generateSampleReport(userEmail) {
    try {
      const sampleReportData = {
        userId: '507f1f77bcf86cd799439011',
        userName: 'Test User',
        userEmail: userEmail,
        successCount: 85,
        failureCount: 15,
        totalRecords: 100,
        timestamp: new Date().toISOString(),
        uploadId: '507f1f77bcf86cd799439012',
        filename: 'sample_books.csv',
        errors: [
          {
            row: 12,
            field: 'isbn',
            message: 'Invalid ISBN format',
            data: { isbn: '123-invalid' }
          },
          {
            row: 25,
            field: 'publishedYear',
            message: 'Published year cannot be in the future',
            data: { publishedYear: '2025' }
          },
          {
            row: 38,
            field: 'price',
            message: 'Price must be a positive number',
            data: { price: '-10.99' }
          },
          {
            row: 45,
            field: 'title',
            message: 'Title is required',
            data: { title: '' }
          },
          {
            row: 67,
            field: 'author',
            message: 'Author is required',
            data: { author: '' }
          }
        ]
      };

      // Generate PDF
      const pdfBuffer = await pdfService.generateBulkInsertionReport(sampleReportData);

      // Send email
      const emailSent = await emailService.sendBulkInsertionReport(
        userEmail,
        sampleReportData,
        pdfBuffer
      );

      logger.info(`Sample report generated and sent to: ${userEmail}`);
      return emailSent;

    } catch (error) {
      logger.error('Error generating sample report:', error);
      throw error;
    }
  }

  // Test email connectivity
  async testEmailService(testEmail) {
    try {
      await emailService.verifyConnection();
      const result = await emailService.sendTestEmail(testEmail);
      logger.info(`Test email sent successfully to: ${testEmail}`);
      return result;
    } catch (error) {
      logger.error('Email service test failed:', error);
      throw error;
    }
  }

  // Get job statistics
  getJobStats() {
    return {
      isRunning: this.isRunning,
      cronExpression: process.env.REPORT_GENERATION_CRON || '*/5 * * * *',
      lastRun: this.lastRun || null,
      nextRun: this.nextRun || null
    };
  }
}

// Initialize Redis connection
(async () => {
  try {
    await redisService.connect();
    logger.info('Redis connected for report generation job');
  } catch (error) {
    logger.error('Failed to connect Redis for report generation job:', error);
  }
})();

// Create and export the job instance
const reportGenerationJob = new ReportGenerationJob();

module.exports = reportGenerationJob;
