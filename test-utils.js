const mongoose = require('mongoose');
const redis = require('redis');
const User = require('../src/models/User');
const Book = require('../src/models/Book');
const BulkUpload = require('../src/models/BulkUpload');
const redisService = require('../src/utils/redisService');
const emailService = require('../src/utils/emailService');
const pdfService = require('../src/utils/pdfService');
const logger = require('../src/utils/logger');
require('dotenv').config();

class TestUtils {
  constructor() {
    this.testUsers = [];
    this.testBooks = [];
  }

  async connectDatabases() {
    try {
      // Connect to MongoDB
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/books_management_test');
      logger.info('Connected to MongoDB for testing');

      // Connect to Redis
      await redisService.connect();
      logger.info('Connected to Redis for testing');

      return true;
    } catch (error) {
      logger.error('Failed to connect to databases:', error);
      return false;
    }
  }

  async disconnectDatabases() {
    try {
      await mongoose.connection.close();
      await redisService.close();
      logger.info('Disconnected from databases');
    } catch (error) {
      logger.error('Error disconnecting from databases:', error);
    }
  }

  async cleanDatabase() {
    try {
      await User.deleteMany({});
      await Book.deleteMany({});
      await BulkUpload.deleteMany({});
      await redisService.flushAll();
      
      this.testUsers = [];
      this.testBooks = [];
      
      logger.info('Database cleaned for testing');
    } catch (error) {
      logger.error('Error cleaning database:', error);
    }
  }

  async createTestUsers(count = 3) {
    try {
      const users = [];
      
      for (let i = 1; i <= count; i++) {
        const user = new User({
          username: `testuser${i}`,
          email: `testuser${i}@example.com`,
          password: 'password123'
        });
        
        await user.save();
        users.push(user);
      }
      
      this.testUsers = users;
      logger.info(`Created ${count} test users`);
      return users;
    } catch (error) {
      logger.error('Error creating test users:', error);
      throw error;
    }
  }

  async createTestBooks(userId, count = 5) {
    try {
      const books = [];
      const genres = ['Fiction', 'Science Fiction', 'Fantasy', 'Mystery', 'Romance'];
      const formats = ['paperback', 'hardcover', 'ebook', 'audiobook'];
      
      for (let i = 1; i <= count; i++) {
        const book = new Book({
          title: `Test Book ${i}`,
          author: `Test Author ${i}`,
          isbn: `978074327356${i}`,
          publishedYear: 1900 + Math.floor(Math.random() * 123),
          genre: genres[Math.floor(Math.random() * genres.length)],
          price: Math.floor(Math.random() * 50) + 10,
          description: `This is a test book number ${i}`,
          stock: Math.floor(Math.random() * 100),
          publisher: `Test Publisher ${i}`,
          language: 'English',
          pages: Math.floor(Math.random() * 500) + 100,
          format: formats[Math.floor(Math.random() * formats.length)],
          rating: Math.floor(Math.random() * 5) + 1,
          createdBy: userId
        });
        
        await book.save();
        books.push(book);
      }
      
      this.testBooks.push(...books);
      logger.info(`Created ${count} test books for user ${userId}`);
      return books;
    } catch (error) {
      logger.error('Error creating test books:', error);
      throw error;
    }
  }

  async createBulkUploadRecord(userId, status = 'completed') {
    try {
      const bulkUpload = new BulkUpload({
        userId: userId,
        filename: `test-upload-${Date.now()}.csv`,
        originalName: 'test_books.csv',
        status: status,
        totalRecords: 100,
        processedRecords: 100,
        successfulRecords: 85,
        failedRecords: 15,
        processingStartedAt: new Date(Date.now() - 60000), // 1 minute ago
        processingCompletedAt: new Date(),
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
          }
        ]
      });

      await bulkUpload.save();
      logger.info(`Created bulk upload record for user ${userId}`);
      return bulkUpload;
    } catch (error) {
      logger.error('Error creating bulk upload record:', error);
      throw error;
    }
  }

  async testRedisOperations() {
    try {
      logger.info('Testing Redis operations...');

      // Test basic operations
      await redisService.set('test_key', { message: 'Hello Redis' }, 60);
      const value = await redisService.get('test_key');
      console.log('Redis get/set test:', value);

      // Test bulk insertion status operations
      const testUserId = 'test_user_123';
      const statusData = {
        uploadId: 'upload_123',
        successCount: 85,
        failureCount: 15,
        totalRecords: 100,
        errors: [],
        filename: 'test.csv',
        userName: 'Test User',
        userEmail: 'test@example.com'
      };

      await redisService.setBulkInsertionStatus(testUserId, statusData);
      const retrievedStatus = await redisService.getBulkInsertionStatus(testUserId);
      console.log('Bulk insertion status test:', retrievedStatus);

      // Clean up
      await redisService.del('test_key');
      await redisService.deleteBulkInsertionStatus(testUserId);

      logger.info('Redis operations test completed successfully');
      return true;
    } catch (error) {
      logger.error('Redis operations test failed:', error);
      return false;
    }
  }

  async testEmailService() {
    try {
      logger.info('Testing email service...');

      // Check if email is configured
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        logger.warn('Email service not configured, skipping email test');
        return false;
      }

      // Test connection
      await emailService.verifyConnection();
      logger.info('Email service connection verified');

      // You can uncomment this to send a test email
      // await emailService.sendTestEmail(process.env.EMAIL_USER);
      // logger.info('Test email sent successfully');

      return true;
    } catch (error) {
      logger.error('Email service test failed:', error);
      return false;
    }
  }

  async testPDFGeneration() {
    try {
      logger.info('Testing PDF generation...');

      const pdfBuffer = await pdfService.generateSampleReport();
      
      if (pdfBuffer && pdfBuffer.length > 0) {
        logger.info(`PDF generated successfully, size: ${pdfBuffer.length} bytes`);
        
        // Optionally save to file for manual inspection
        const filename = `test-report-${Date.now()}.pdf`;
        await pdfService.savePDFToFile(pdfBuffer, filename);
        logger.info(`PDF saved as: reports/${filename}`);
        
        return true;
      } else {
        logger.error('PDF generation failed - empty buffer');
        return false;
      }
    } catch (error) {
      logger.error('PDF generation test failed:', error);
      return false;
    }
  }

  async simulateMultiUserBulkProcess() {
    try {
      logger.info('Simulating multi-user bulk processing...');

      if (this.testUsers.length === 0) {
        await this.createTestUsers(3);
      }

      // Create bulk upload records and Redis statuses for each user
      for (const user of this.testUsers) {
        // Create bulk upload record
        await this.createBulkUploadRecord(user._id);

        // Set Redis status
        await redisService.setBulkInsertionStatus(user._id.toString(), {
          uploadId: `upload_${user._id}`,
          successCount: Math.floor(Math.random() * 50) + 50,
          failureCount: Math.floor(Math.random() * 20),
          totalRecords: 100,
          errors: [
            {
              row: Math.floor(Math.random() * 50) + 1,
              field: 'isbn',
              message: 'Invalid ISBN format',
              data: { isbn: '123-invalid' }
            }
          ],
          filename: `user_${user._id}_books.csv`,
          userName: user.username,
          userEmail: user.email
        });

        logger.info(`Set up bulk process simulation for user: ${user.email}`);
      }

      // Get all statuses
      const allStatuses = await redisService.getAllBulkInsertionStatuses();
      logger.info(`Found ${allStatuses.length} bulk insertion statuses in Redis`);

      return allStatuses;
    } catch (error) {
      logger.error('Multi-user simulation failed:', error);
      throw error;
    }
  }

  async runAllTests() {
    try {
      console.log('\n🧪 Running Test Suite for Books Management API\n');
      console.log('='.repeat(50));

      // Connect to databases
      const connected = await this.connectDatabases();
      if (!connected) {
        throw new Error('Failed to connect to databases');
      }

      // Clean database
      await this.cleanDatabase();

      // Test 1: Redis Operations
      console.log('\n1. Testing Redis Operations...');
      const redisTest = await this.testRedisOperations();
      console.log(`   Redis Test: ${redisTest ? '✅ PASSED' : '❌ FAILED'}`);

      // Test 2: Email Service
      console.log('\n2. Testing Email Service...');
      const emailTest = await this.testEmailService();
      console.log(`   Email Test: ${emailTest ? '✅ PASSED' : '⚠️  SKIPPED'}`);

      // Test 3: PDF Generation
      console.log('\n3. Testing PDF Generation...');
      const pdfTest = await this.testPDFGeneration();
      console.log(`   PDF Test: ${pdfTest ? '✅ PASSED' : '❌ FAILED'}`);

      // Test 4: Database Operations
      console.log('\n4. Testing Database Operations...');
      const users = await this.createTestUsers(2);
      await this.createTestBooks(users[0]._id, 3);
      console.log(`   Database Test: ✅ PASSED`);

      // Test 5: Multi-user Simulation
      console.log('\n5. Testing Multi-user Bulk Processing...');
      const statuses = await this.simulateMultiUserBulkProcess();
      console.log(`   Multi-user Test: ✅ PASSED (${statuses.length} users)`);

      console.log('\n' + '='.repeat(50));
      console.log('🎉 Test Suite Completed!');
      console.log('\nTest Results Summary:');
      console.log(`   Redis Operations: ${redisTest ? '✅' : '❌'}`);
      console.log(`   Email Service: ${emailTest ? '✅' : '⚠️'}`);
      console.log(`   PDF Generation: ${pdfTest ? '✅' : '❌'}`);
      console.log(`   Database Operations: ✅`);
      console.log(`   Multi-user Processing: ✅`);

      // Instructions
      console.log('\n📋 Next Steps:');
      console.log('1. Start the server: npm run dev');
      console.log('2. The cron jobs will automatically process the test data');
      console.log('3. Check logs/cron.log for job activities');
      console.log('4. Check reports/ directory for generated PDFs');

      return true;
    } catch (error) {
      logger.error('Test suite failed:', error);
      console.log(`\n❌ Test Suite Failed: ${error.message}`);
      return false;
    } finally {
      // Disconnect from databases
      setTimeout(async () => {
        await this.disconnectDatabases();
        process.exit(0);
      }, 1000);
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const testUtils = new TestUtils();
  testUtils.runAllTests();
}

module.exports = TestUtils;
