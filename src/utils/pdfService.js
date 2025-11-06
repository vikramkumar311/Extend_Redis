const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class PDFService {
  constructor() {
    // Ensure reports directory exists
    this.reportsDir = 'reports';
    if (!fs.existsSync(this.reportsDir)) {
      fs.mkdirSync(this.reportsDir, { recursive: true });
    }
  }

  async generateBulkInsertionReport(reportData) {
    return new Promise((resolve, reject) => {
      try {
        const {
          userId,
          userName,
          userEmail,
          successCount,
          failureCount,
          totalRecords,
          timestamp,
          uploadId,
          filename,
          errors = []
        } = reportData;

        // Create a new PDF document
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50,
          info: {
            Title: 'Bulk Books Import Report',
            Author: 'Books Management System',
            Subject: `Import Report for ${filename}`,
            Keywords: 'books, import, report, bulk',
            CreationDate: new Date(),
            ModificationDate: new Date()
          }
        });

        const chunks = [];
        
        // Collect PDF data
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(chunks);
          resolve(pdfBuffer);
        });
        doc.on('error', reject);

        // Calculate metrics
        const successRate = totalRecords > 0 ? ((successCount / totalRecords) * 100).toFixed(2) : 0;
        const failureRate = totalRecords > 0 ? ((failureCount / totalRecords) * 100).toFixed(2) : 0;

        // Header
        this.addHeader(doc, 'Bulk Books Import Report');

        // Report Info Section
        doc.fontSize(16).text('Report Information', { underline: true });
        doc.moveDown(0.5);
        
        doc.fontSize(12);
        const reportInfo = [
          ['Report Generated:', new Date().toLocaleString()],
          ['User ID:', userId],
          ['User Name:', userName || 'N/A'],
          ['User Email:', userEmail],
          ['Upload ID:', uploadId],
          ['File Name:', filename],
          ['Processing Date:', new Date(timestamp).toLocaleString()]
        ];

        this.addTable(doc, reportInfo, 50, doc.y);
        doc.moveDown(1);

        // Summary Section
        doc.fontSize(16).text('Import Summary', { underline: true });
        doc.moveDown(0.5);

        // Add colored boxes for metrics
        this.addMetricBox(doc, 'Total Records', totalRecords, '#3498db', 50, doc.y);
        this.addMetricBox(doc, 'Successful', successCount, '#27ae60', 200, doc.y - 60);
        this.addMetricBox(doc, 'Failed', failureCount, '#e74c3c', 350, doc.y - 60);
        this.addMetricBox(doc, 'Success Rate', `${successRate}%`, '#9b59b6', 500, doc.y - 60);

        doc.y += 20;

        // Status
        const status = failureCount > 0 ? 'Completed with Errors' : 'Successfully Completed';
        const statusColor = failureCount > 0 ? '#f39c12' : '#27ae60';
        
        doc.fontSize(14).fillColor(statusColor).text(`Status: ${status}`, 50, doc.y);
        doc.fillColor('#000000');
        doc.moveDown(1.5);

        // Detailed Statistics
        if (totalRecords > 0) {
          doc.fontSize(16).text('Detailed Statistics', { underline: true });
          doc.moveDown(0.5);
          
          const stats = [
            ['Total Records Processed:', totalRecords.toString()],
            ['Successfully Imported:', `${successCount} (${successRate}%)`],
            ['Failed to Import:', `${failureCount} (${failureRate}%)`],
            ['Processing Time:', this.formatProcessingTime(timestamp)]
          ];

          this.addTable(doc, stats, 50, doc.y);
          doc.moveDown(1);
        }

        // Errors Section
        if (errors.length > 0) {
          doc.fontSize(16).text('Import Errors', { underline: true });
          doc.moveDown(0.5);
          
          doc.fontSize(12).text(`Found ${errors.length} error(s) during import:`, 50, doc.y);
          doc.moveDown(0.5);

          errors.forEach((error, index) => {
            // Check if we need a new page
            if (doc.y > doc.page.height - 150) {
              doc.addPage();
              doc.y = 50;
            }

            // Error box
            const errorY = doc.y;
            doc.rect(50, errorY, doc.page.width - 100, 60)
               .fillAndStroke('#ffebee', '#e57373')
               .fillColor('#000000');

            doc.fontSize(10)
               .text(`Error #${index + 1}`, 60, errorY + 10)
               .fontSize(11)
               .text(`Row: ${error.row || 'N/A'}`, 60, errorY + 25)
               .text(`Field: ${error.field || 'N/A'}`, 200, errorY + 25)
               .text(`Message: ${error.message || 'Unknown error'}`, 60, errorY + 40);

            doc.y = errorY + 70;
          });

          doc.moveDown(1);
        }

        // Recommendations Section
        doc.addPage();
        doc.fontSize(16).text('Recommendations', { underline: true });
        doc.moveDown(0.5);

        let recommendations = [];
        
        if (failureCount === 0) {
          recommendations.push('✅ All records were imported successfully!');
          recommendations.push('✅ No action required.');
        } else {
          recommendations.push('⚠️ Some records failed to import. Please review the errors above.');
          recommendations.push('📝 Fix the data issues in your CSV file and re-upload if needed.');
          
          if (failureCount > successCount) {
            recommendations.push('🔍 Consider reviewing your CSV format against the sample template.');
          }
          
          recommendations.push('📞 Contact support if you need assistance with data formatting.');
        }

        doc.fontSize(12);
        recommendations.forEach(rec => {
          doc.text(`• ${rec}`, 70, doc.y);
          doc.moveDown(0.5);
        });

        // Footer
        this.addFooter(doc);

        // Finalize the PDF
        doc.end();

      } catch (error) {
        logger.error('Error generating PDF report:', error);
        reject(error);
      }
    });
  }

  addHeader(doc, title) {
    // Header background
    doc.rect(0, 0, doc.page.width, 80)
       .fillAndStroke('#3498db', '#2980b9');

    // Title
    doc.fillColor('#ffffff')
       .fontSize(24)
       .text(title, 50, 30);

    // Reset position
    doc.y = 100;
    doc.fillColor('#000000');
  }

  addFooter(doc) {
    const pageCount = doc.bufferedPageRange().count;
    
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      
      // Footer line
      doc.moveTo(50, doc.page.height - 50)
         .lineTo(doc.page.width - 50, doc.page.height - 50)
         .stroke('#cccccc');

      // Footer text
      doc.fontSize(10)
         .fillColor('#666666')
         .text('Books Management System - Bulk Import Report', 50, doc.page.height - 40)
         .text(`Page ${i + 1} of ${pageCount}`, doc.page.width - 100, doc.page.height - 40);
    }
  }

  addTable(doc, data, x, y) {
    const startY = y;
    const rowHeight = 20;
    const col1Width = 150;
    const col2Width = 300;

    data.forEach((row, index) => {
      const currentY = startY + (index * rowHeight);
      
      // Alternate row background
      if (index % 2 === 0) {
        doc.rect(x, currentY, col1Width + col2Width, rowHeight)
           .fillAndStroke('#f8f9fa', '#f8f9fa');
      }

      // Text
      doc.fillColor('#000000')
         .fontSize(11)
         .text(row[0], x + 5, currentY + 5)
         .text(row[1], x + col1Width + 5, currentY + 5);
    });

    doc.y = startY + (data.length * rowHeight) + 10;
  }

  addMetricBox(doc, label, value, color, x, y) {
    const boxWidth = 120;
    const boxHeight = 60;

    // Box background
    doc.rect(x, y, boxWidth, boxHeight)
       .fillAndStroke(color, color);

    // Value
    doc.fillColor('#ffffff')
       .fontSize(18)
       .text(value.toString(), x + 10, y + 10, { width: boxWidth - 20, align: 'center' });

    // Label
    doc.fontSize(10)
       .text(label, x + 10, y + 35, { width: boxWidth - 20, align: 'center' });

    doc.fillColor('#000000');
  }

  formatProcessingTime(timestamp) {
    const processedAt = new Date(timestamp);
    const now = new Date();
    const diffMs = now - processedAt;
    const diffMins = Math.round(diffMs / 60000);
    
    if (diffMins < 1) return 'Less than 1 minute ago';
    if (diffMins < 60) return `${diffMins} minute(s) ago`;
    
    const diffHours = Math.round(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour(s) ago`;
    
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays} day(s) ago`;
  }

  async savePDFToFile(pdfBuffer, filename) {
    try {
      const filePath = path.join(this.reportsDir, filename);
      fs.writeFileSync(filePath, pdfBuffer);
      logger.info(`PDF report saved to: ${filePath}`);
      return filePath;
    } catch (error) {
      logger.error('Error saving PDF to file:', error);
      throw error;
    }
  }

  async generateSampleReport() {
    const sampleData = {
      userId: '507f1f77bcf86cd799439011',
      userName: 'John Doe',
      userEmail: 'john.doe@example.com',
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
          message: 'Invalid ISBN format'
        },
        {
          row: 25,
          field: 'publishedYear',
          message: 'Published year cannot be in the future'
        },
        {
          row: 38,
          field: 'price',
          message: 'Price must be a positive number'
        }
      ]
    };

    return this.generateBulkInsertionReport(sampleData);
  }
}

// Create singleton instance
const pdfService = new PDFService();

module.exports = pdfService;
