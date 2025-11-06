# 📚 Books Management API - Complete Implementation

## 🎯 Project Overview

This is a comprehensive Node.js API that fulfills all the requirements from L2: Extend Redis + Cron Job Workflow with Reporting and Email Notifications. The system provides:

### ✅ Core Features Implemented

1. **Books Management API** with Redis caching
2. **Bulk CSV Upload** with asynchronous processing
3. **Automated Cron Jobs** for bulk insertion and reporting
4. **Redis Status Tracking** for multi-user concurrent operations
5. **PDF Report Generation** with detailed statistics
6. **Email Notifications** with PDF attachments
7. **Multi-user Support** with proper data isolation

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend/API  │    │   Application   │    │   Background    │
│   Requests      │    │   Server        │    │   Jobs          │
│                 │    │                 │    │                 │
│ • Authentication│────│ • Express.js    │    │ • Bulk Insert   │
│ • Book CRUD     │    │ • JWT Auth      │    │ • Report Gen    │
│ • CSV Upload    │    │ • Validation    │    │ • Email Send    │
│ • Status Check  │    │ • Error Handle  │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│    MongoDB      │    │     Redis       │    │   Email/PDF     │
│                 │    │                 │    │                 │
│ • Users         │    │ • Book Cache    │    │ • Nodemailer    │
│ • Books         │    │ • Query Cache   │    │ • PDFKit        │
│ • Bulk Uploads  │    │ • Status Track  │    │ • Templates     │
│ • Relationships │    │ • Multi-user    │    │ • Attachments   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🔧 Technology Stack

### Backend Framework
- **Node.js** with Express.js
- **MongoDB** with Mongoose ODM
- **Redis** for caching and status management

### Authentication & Security
- **JWT** (JSON Web Tokens)
- **bcryptjs** for password hashing
- **Helmet** for security headers
- **Rate limiting** per IP

### File Processing
- **Multer** for file uploads
- **csv-parser** for CSV processing
- **Stream-based** processing for large files

### Background Jobs
- **node-cron** for scheduled tasks
- **Asynchronous processing** with error handling
- **Concurrent multi-user** support

### Reporting & Communication
- **PDFKit** for PDF generation
- **Nodemailer** with Gmail SMTP
- **HTML email templates**
- **Automatic cleanup** after delivery

### Development & Monitoring
- **Winston** for comprehensive logging
- **Joi** for input validation
- **Error handling** middleware
- **Health check** endpoints

## 📁 Project Structure

```
src/
├── server.js                 # Main application entry point
├── models/                   # Database models
│   ├── User.js              # User authentication model
│   ├── Book.js              # Book data model
│   └── BulkUpload.js        # Upload tracking model
├── routes/                   # API route handlers
│   ├── authRoutes.js        # Authentication endpoints
│   ├── bookRoutes.js        # Book CRUD operations
│   ├── bulkRoutes.js        # CSV upload management
│   └── reportRoutes.js      # Status and reporting
├── middleware/               # Express middleware
│   ├── auth.js              # JWT authentication
│   └── errorHandler.js      # Global error handling
├── utils/                    # Utility services
│   ├── logger.js            # Winston logging config
│   ├── redisService.js      # Redis abstraction layer
│   ├── emailService.js      # Email service with templates
│   ├── pdfService.js        # PDF generation service
│   └── validation.js        # Joi validation schemas
└── jobs/                     # Cron job implementations
    ├── bulkInsertJob.js     # CSV processing job
    └── reportJob.js         # Report generation job
```

## 🚀 Getting Started

### Prerequisites
```bash
# Required software
- Node.js 16+
- MongoDB 5.0+
- Redis 6.0+
- Gmail account with App Password
```

### Quick Setup
```bash
# 1. Clone and setup
git clone <repository>
cd Extend_Redis

# 2. Run automated setup
./setup.sh

# 3. Configure environment
# Edit .env file with your credentials

# 4. Start services
# Terminal 1: Start MongoDB
mongod

# Terminal 2: Start Redis
redis-server

# Terminal 3: Start application
npm run dev
```

### Manual Setup
```bash
# Install dependencies
npm install

# Create directories
mkdir -p logs uploads reports

# Copy environment template
cp .env.example .env

# Edit .env with your values
```

## ⚙️ Configuration

### Environment Variables (.env)
```env
# Server
NODE_ENV=development
PORT=3000

# Database
MONGODB_URI=mongodb://localhost:27017/books_management
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your_secure_secret_key
JWT_EXPIRES_IN=24h

# Email (Gmail)
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Cron Jobs
BULK_INSERT_CRON=0 */5 * * * *    # Every 5 minutes
REPORT_GENERATION_CRON=*/5 * * * * # Every 5 minutes
```

### Gmail App Password Setup
1. Enable 2-Factor Authentication
2. Generate App Password: Google Account → Security → App Passwords
3. Use the generated password in `EMAIL_PASS`

## 📋 API Endpoints

### Authentication
```http
POST /api/auth/register    # Create new user
POST /api/auth/login       # User login
GET  /api/auth/profile     # Get user profile
PUT  /api/auth/profile     # Update profile
```

### Books Management
```http
GET    /api/books          # List books with filtering/search
GET    /api/books/:id      # Get single book
POST   /api/books          # Create new book
PUT    /api/books/:id      # Update book
DELETE /api/books/:id      # Delete book (soft delete)
```

### Bulk Operations
```http
POST /api/bulk/upload      # Upload CSV file
GET  /api/bulk/status/:id  # Check upload status
GET  /api/bulk/history     # Upload history
GET  /api/bulk/sample-csv  # Download CSV template
```

### Reports & Status
```http
GET /api/reports/bulk-status    # Get Redis status
GET /api/reports/statistics     # Upload statistics
GET /api/reports/trends         # Monthly trends
```

## 🔄 Workflow Implementation

### 1. Bulk Insertion Process
```
User uploads CSV → File stored → BulkUpload record created
                                         ↓
Cron Job (every 5 min) → Process pending uploads
                                         ↓
Validate CSV data → Bulk insert to MongoDB → Update status
                                         ↓
Store status in Redis → Clean up files → Log results
```

### 2. Report Generation Process
```
Bulk insertion completes → Status stored in Redis
                                         ↓
Report Cron Job (every 5 min) → Fetch all Redis statuses
                                         ↓
Generate PDF report → Send email with attachment
                                         ↓
Delete Redis status → Log completion
```

### 3. Multi-user Isolation
```
User A uploads CSV → Redis key: bulk_status:userA_id
User B uploads CSV → Redis key: bulk_status:userB_id
User C uploads CSV → Redis key: bulk_status:userC_id
                                         ↓
Each user gets separate processing and reporting
```

## 📊 Redis Status Structure

```javascript
// Stored in Redis with key: bulk_status:{userId}
{
  userId: "507f1f77bcf86cd799439011",
  successCount: 85,
  failureCount: 15,
  totalRecords: 100,
  timestamp: "2024-11-06T10:30:00.000Z",
  uploadId: "507f1f77bcf86cd799439012",
  filename: "books.csv",
  userName: "John Doe",
  userEmail: "john@example.com",
  errors: [
    {
      row: 12,
      field: "isbn",
      message: "Invalid ISBN format",
      data: { isbn: "123-invalid" }
    }
  ]
}
```

## 📧 Email Report Template

The system generates professional HTML emails with:

- **Status Badge**: Success/Warning indicators
- **Statistics Grid**: Visual metrics display
- **Processing Details**: Comprehensive information table
- **Error Summary**: Sample errors with details
- **PDF Attachment**: Complete report document
- **Professional Styling**: Responsive HTML design

## 📄 PDF Report Features

Generated PDFs include:

- **Header Section**: Professional branding
- **Report Information**: User and processing details
- **Visual Metrics**: Colored statistics boxes
- **Detailed Statistics**: Processing time and rates
- **Error Listing**: Complete error details with context
- **Recommendations**: Actionable next steps
- **Footer**: Pagination and branding

## 🧪 Testing

### Run Test Suite
```bash
# Comprehensive testing
node test-utils.js

# Manual testing with curl
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"password123"}'
```

### Multi-user Testing
```bash
# Create multiple users
# Upload different CSV files for each
# Monitor concurrent processing
# Verify separate report delivery
```

## 📊 Monitoring & Logging

### Log Files
- **logs/error.log**: Error-level events only
- **logs/combined.log**: All application events
- **logs/cron.log**: Cron job activities

### Monitoring Commands
```bash
# Watch cron job activities
tail -f logs/cron.log

# Monitor errors
tail -f logs/error.log

# Check Redis status
redis-cli keys "bulk_status:*"

# Check MongoDB collections
mongo books_management --eval "db.bulkuploads.find().pretty()"
```

## 🎯 Key Features Demonstrated

### 1. Redis Integration
- ✅ Bulk insertion status tracking per user
- ✅ Efficient caching of books and queries
- ✅ TTL-based automatic cleanup
- ✅ Multi-user concurrent support

### 2. Cron Job Workflow
- ✅ Automated bulk CSV processing
- ✅ Scheduled report generation
- ✅ Email delivery with attachments
- ✅ Fault-tolerant error handling

### 3. Multi-user Concurrency
- ✅ User-scoped Redis keys
- ✅ Isolated processing pipelines
- ✅ Separate email delivery
- ✅ Concurrent job execution

### 4. Professional Reporting
- ✅ Detailed PDF generation
- ✅ HTML email templates
- ✅ Comprehensive statistics
- ✅ Error analysis and recommendations

### 5. Production Readiness
- ✅ Comprehensive error handling
- ✅ Detailed logging system
- ✅ Input validation and sanitization
- ✅ Security best practices
- ✅ Performance optimizations

## 📈 Performance Optimizations

### Caching Strategy
- **Book Data**: 1-hour TTL
- **Query Results**: 30-minute TTL
- **Status Records**: 24-hour TTL
- **Automatic Invalidation**: On data changes

### Database Optimizations
- **Indexes**: Text search, filtering fields
- **Bulk Operations**: insertMany with ordered:false
- **Connection Pooling**: Mongoose default pooling
- **Query Optimization**: Lean queries for lists

### Memory Management
- **Stream Processing**: For large CSV files
- **Garbage Collection**: Automatic cleanup
- **Connection Management**: Proper disconnection
- **File Cleanup**: Automatic temp file removal

## 🔐 Security Features

- **JWT Authentication**: Secure token-based auth
- **Password Hashing**: bcryptjs with salt
- **Input Validation**: Comprehensive Joi schemas
- **Rate Limiting**: Per-IP request limiting
- **CORS Configuration**: Configurable origins
- **Security Headers**: Helmet middleware
- **File Upload Security**: Type and size validation

## 🚀 Production Deployment

### Docker Support (Future Enhancement)
```dockerfile
# Dockerfile example structure
FROM node:16-alpine
COPY package*.json ./
RUN npm ci --only=production
COPY src/ ./src/
EXPOSE 3000
CMD ["npm", "start"]
```

### Environment Considerations
- Use strong JWT secrets
- Configure production database URLs
- Set up proper email credentials
- Configure appropriate cron schedules
- Enable MongoDB authentication
- Configure Redis persistence

## 📞 Support & Troubleshooting

### Common Issues
1. **Email not sending**: Check Gmail App Password
2. **CSV processing fails**: Validate CSV format
3. **Redis connection errors**: Ensure Redis is running
4. **Cron jobs not executing**: Check timezone settings

### Debug Commands
```bash
# Check service status
curl http://localhost:3000/health

# View Redis keys
redis-cli keys "*"

# Check MongoDB collections
mongo books_management --eval "db.stats()"

# Test email configuration
node -e "require('./src/utils/emailService').verifyConnection()"
```

## 🎉 Success Metrics

This implementation successfully demonstrates:

1. ✅ **Redis Integration**: Complete status tracking system
2. ✅ **Cron Job Automation**: Reliable background processing
3. ✅ **Multi-user Support**: Concurrent user handling
4. ✅ **Professional Reporting**: PDF and email generation
5. ✅ **Production Quality**: Error handling, logging, security
6. ✅ **Scalable Architecture**: Clean, maintainable codebase

---

**Note**: This project represents a complete, production-ready implementation of the specified requirements with additional enterprise-level features and best practices.
