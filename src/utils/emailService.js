const nodemailer = require('nodemailer');
const logger = require('./logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.isConfigured = false;
    this.configure();
  }

  configure() {
    try {
      // Check if email configuration is provided
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        logger.warn('Email configuration not found. Email service will be disabled.');
        return;
      }

      this.transporter = nodemailer.createTransporter({
        service: process.env.EMAIL_SERVICE || 'gmail',
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: process.env.EMAIL_SECURE === 'true' || false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        },
        tls: {
          rejectUnauthorized: false
        }
      });

      this.isConfigured = true;
      logger.info('Email service configured successfully');
    } catch (error) {
      logger.error('Failed to configure email service:', error);
      this.isConfigured = false;
    }
  }

  async verifyConnection() {
    if (!this.isConfigured) {
      throw new Error('Email service not configured');
    }

    try {
      await this.transporter.verify();
      logger.info('Email service connection verified');
      return true;
    } catch (error) {
      logger.error('Email service verification failed:', error);
      throw error;
    }
  }

  async sendBulkInsertionReport(userEmail, reportData, pdfBuffer) {
    if (!this.isConfigured) {
      logger.warn('Email service not configured. Cannot send report.');
      return false;
    }

    try {
      const { 
        userName, 
        successCount, 
        failureCount, 
        totalRecords, 
        timestamp, 
        uploadId,
        filename,
        errors = []
      } = reportData;

      const successRate = totalRecords > 0 ? ((successCount / totalRecords) * 100).toFixed(2) : 0;
      const hasErrors = failureCount > 0;

      const mailOptions = {
        from: {
          name: 'Books Management System',
          address: process.env.EMAIL_USER
        },
        to: userEmail,
        subject: `Bulk Books Import Report - ${hasErrors ? 'Completed with Errors' : 'Successful'}`,
        html: this.generateReportEmailHtml({
          userName,
          successCount,
          failureCount,
          totalRecords,
          successRate,
          timestamp,
          uploadId,
          filename,
          hasErrors,
          errors: errors.slice(0, 5) // Show first 5 errors in email
        }),
        attachments: [
          {
            filename: `bulk-import-report-${uploadId}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf'
          }
        ]
      };

      const result = await this.transporter.sendMail(mailOptions);
      logger.info(`Bulk insertion report sent to ${userEmail}`, { messageId: result.messageId });
      return true;
    } catch (error) {
      logger.error('Failed to send bulk insertion report:', error);
      throw error;
    }
  }

  generateReportEmailHtml(data) {
    const {
      userName,
      successCount,
      failureCount,
      totalRecords,
      successRate,
      timestamp,
      uploadId,
      filename,
      hasErrors,
      errors
    } = data;

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Bulk Import Report</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f4f4f4;
            }
            .container {
                background-color: white;
                padding: 30px;
                border-radius: 10px;
                box-shadow: 0 0 20px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                border-bottom: 3px solid #007bff;
                padding-bottom: 20px;
                margin-bottom: 30px;
            }
            .header h1 {
                color: #007bff;
                margin: 0;
                font-size: 28px;
            }
            .status-badge {
                display: inline-block;
                padding: 8px 16px;
                border-radius: 20px;
                font-weight: bold;
                font-size: 14px;
                margin-top: 10px;
            }
            .success {
                background-color: #d4edda;
                color: #155724;
                border: 1px solid #c3e6cb;
            }
            .warning {
                background-color: #fff3cd;
                color: #856404;
                border: 1px solid #ffeaa7;
            }
            .summary {
                background-color: #f8f9fa;
                padding: 20px;
                border-radius: 8px;
                margin: 20px 0;
                border-left: 4px solid #007bff;
            }
            .summary h2 {
                color: #007bff;
                margin-top: 0;
                font-size: 20px;
            }
            .stats-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
                margin: 20px 0;
            }
            .stat-item {
                background-color: white;
                padding: 15px;
                border-radius: 6px;
                text-align: center;
                border: 2px solid #e9ecef;
            }
            .stat-number {
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 5px;
            }
            .success-stat { color: #28a745; }
            .error-stat { color: #dc3545; }
            .total-stat { color: #007bff; }
            .rate-stat { color: #6f42c1; }
            .stat-label {
                font-size: 12px;
                color: #6c757d;
                text-transform: uppercase;
                letter-spacing: 1px;
            }
            .details {
                margin: 20px 0;
            }
            .details table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
            }
            .details th, .details td {
                padding: 10px;
                text-align: left;
                border-bottom: 1px solid #dee2e6;
            }
            .details th {
                background-color: #f8f9fa;
                font-weight: bold;
                color: #495057;
            }
            .errors-section {
                margin-top: 30px;
                padding: 20px;
                background-color: #f8d7da;
                border-radius: 8px;
                border-left: 4px solid #dc3545;
            }
            .errors-section h3 {
                color: #721c24;
                margin-top: 0;
            }
            .error-item {
                background-color: white;
                padding: 10px;
                margin: 8px 0;
                border-radius: 4px;
                border-left: 3px solid #dc3545;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                padding-top: 20px;
                border-top: 1px solid #dee2e6;
                color: #6c757d;
                font-size: 14px;
            }
            .attachment-note {
                background-color: #d1ecf1;
                border: 1px solid #bee5eb;
                border-radius: 4px;
                padding: 15px;
                margin: 20px 0;
                text-align: center;
            }
            .attachment-note strong {
                color: #0c5460;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>📚 Bulk Books Import Report</h1>
                <span class="status-badge ${hasErrors ? 'warning' : 'success'}">
                    ${hasErrors ? 'Completed with Errors' : 'Successfully Completed'}
                </span>
            </div>

            <div class="summary">
                <h2>Hello ${userName || 'User'},</h2>
                <p>Your bulk books import has been processed. Here's a summary of the results:</p>
            </div>

            <div class="stats-grid">
                <div class="stat-item">
                    <div class="stat-number total-stat">${totalRecords}</div>
                    <div class="stat-label">Total Records</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number success-stat">${successCount}</div>
                    <div class="stat-label">Successful</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number error-stat">${failureCount}</div>
                    <div class="stat-label">Failed</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number rate-stat">${successRate}%</div>
                    <div class="stat-label">Success Rate</div>
                </div>
            </div>

            <div class="details">
                <h3>📋 Import Details</h3>
                <table>
                    <tr>
                        <th>File Name</th>
                        <td>${filename}</td>
                    </tr>
                    <tr>
                        <th>Upload ID</th>
                        <td>${uploadId}</td>
                    </tr>
                    <tr>
                        <th>Processed At</th>
                        <td>${new Date(timestamp).toLocaleString()}</td>
                    </tr>
                    <tr>
                        <th>Status</th>
                        <td><strong style="color: ${hasErrors ? '#856404' : '#155724'}">${hasErrors ? 'Completed with Errors' : 'Successfully Completed'}</strong></td>
                    </tr>
                </table>
            </div>

            ${hasErrors && errors.length > 0 ? `
            <div class="errors-section">
                <h3>⚠️ Sample Errors (First 5)</h3>
                <p><strong>Note:</strong> Complete error details are available in the attached PDF report.</p>
                ${errors.map(error => `
                    <div class="error-item">
                        <strong>Row ${error.row}:</strong> ${error.message}
                        ${error.field ? `<br><small><strong>Field:</strong> ${error.field}</small>` : ''}
                    </div>
                `).join('')}
                ${failureCount > 5 ? `<p><em>... and ${failureCount - 5} more errors (see PDF attachment)</em></p>` : ''}
            </div>
            ` : ''}

            <div class="attachment-note">
                <strong>📎 PDF Report Attached</strong><br>
                A detailed PDF report with complete information is attached to this email.
            </div>

            <div class="footer">
                <p>This is an automated email from the Books Management System.</p>
                <p>If you have any questions, please contact our support team.</p>
                <hr style="margin: 20px 0; border: none; border-top: 1px solid #dee2e6;">
                <p><small>Generated on ${new Date().toLocaleString()}</small></p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  async sendTestEmail(toEmail) {
    if (!this.isConfigured) {
      throw new Error('Email service not configured');
    }

    try {
      const mailOptions = {
        from: {
          name: 'Books Management System',
          address: process.env.EMAIL_USER
        },
        to: toEmail,
        subject: 'Test Email - Books Management System',
        html: `
          <h2>Test Email</h2>
          <p>This is a test email from the Books Management System.</p>
          <p>If you received this email, the email service is working correctly.</p>
          <p><small>Sent at: ${new Date().toLocaleString()}</small></p>
        `
      };

      const result = await this.transporter.sendMail(mailOptions);
      logger.info(`Test email sent to ${toEmail}`, { messageId: result.messageId });
      return result;
    } catch (error) {
      logger.error('Failed to send test email:', error);
      throw error;
    }
  }
}

// Create singleton instance
const emailService = new EmailService();

module.exports = emailService;
