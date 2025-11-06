# Books Management API with Redis, Bulk Upload & Email Reports

A comprehensive Node.js API for managing books with Redis caching, bulk CSV upload functionality, automated processing via cron jobs, and email report generation with PDF attachments.

## Features

### Core Functionality
- **User Authentication**: JWT-based authentication with registration and login
- **Book Management**: Complete CRUD operations for books
- **Advanced Search**: Text search, filtering by genre, author, price range, etc.
- **Redis Caching**: Intelligent caching of books and queries for improved performance

### Bulk Upload System
- **CSV Upload**: Support for bulk book uploads via CSV files
- **Asynchronous Processing**: Background processing of uploads using cron jobs
- **Status Tracking**: Real-time status updates stored in Redis
- **Error Handling**: Detailed error reporting for failed records

### Automated Reporting
- **PDF Generation**: Automatic generation of detailed PDF reports
- **Email Notifications**: Email reports sent to users with PDF attachments
- **Multi-user Support**: Concurrent processing for multiple users
- **Status Management**: Automatic cleanup after successful report delivery

## Technology Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Cache**: Redis for caching and status management
- **Authentication**: JWT (JSON Web Tokens)
- **File Processing**: Multer for uploads, CSV-Parser for processing
- **PDF Generation**: PDFKit for report generation
- **Email Service**: Nodemailer with Gmail SMTP
- **Task Scheduling**: Node-cron for automated jobs
- **Logging**: Winston for comprehensive logging
- **Validation**: Joi for request validation

## Project Structure

```
src/
├── server.js                 # Main application entry point
├── models/                   # Database models
│   ├── User.js              # User model
│   ├── Book.js              # Book model
│   └── BulkUpload.js        # Bulk upload tracking model
├── routes/                   # API routes
│   ├── authRoutes.js        # Authentication routes
│   ├── bookRoutes.js        # Book management routes
│   ├── bulkRoutes.js        # Bulk upload routes
│   └── reportRoutes.js      # Report and status routes
├── middleware/               # Express middleware
│   ├── auth.js              # Authentication middleware
│   └── errorHandler.js      # Global error handler
├── utils/                    # Utility modules
│   ├── logger.js            # Winston logger configuration
│   ├── redisService.js      # Redis service abstraction
│   ├── emailService.js      # Email service with templates
│   ├── pdfService.js        # PDF generation service
│   └── validation.js        # Joi validation schemas
└── jobs/                     # Cron job implementations
    ├── bulkInsertJob.js     # Bulk insertion processor
    └── reportJob.js         # Report generation and email sender
```

## Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v5.0 or higher)
- Redis (v6.0 or higher)
- Gmail account with App Password (for email functionality)

### 1. Clone and Install
```bash
git clone <repository-url>
cd books-management-api
npm install
```

### 2. Environment Configuration
Copy `.env.example` to `.env` and configure:

```env
# Server Configuration
NODE_ENV=development
PORT=3000

# Database
MONGODB_URI=mongodb://localhost:27017/books_management

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your_secure_jwt_secret_key_here
JWT_EXPIRES_IN=24h

# Email Configuration (Gmail)
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Cron Jobs
BULK_INSERT_CRON=0 */5 * * * *
REPORT_GENERATION_CRON=*/5 * * * *
```

### 3. Gmail App Password Setup
1. Enable 2-Factor Authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a password for "Mail"
   - Use this password in `EMAIL_PASS`

### 4. Start Services
```bash
# Start MongoDB
mongod

# Start Redis
redis-server

# Start the application
npm run dev
```

## API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

#### Get Profile
```http
GET /api/auth/profile
Authorization: Bearer <jwt_token>
```

### Book Management Endpoints

#### Get All Books
```http
GET /api/books?page=1&limit=10&search=gatsby&genre=fiction&sortBy=title&sortOrder=asc
Authorization: Bearer <jwt_token>
```

#### Get Single Book
```http
GET /api/books/:id
Authorization: Bearer <jwt_token>
```

#### Create Book
```http
POST /api/books
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "title": "The Great Gatsby",
  "author": "F. Scott Fitzgerald",
  "isbn": "9780743273565",
  "publishedYear": 1925,
  "genre": "Fiction",
  "price": 12.99,
  "description": "A classic American novel",
  "stock": 50,
  "publisher": "Scribner",
  "language": "English",
  "pages": 180,
  "format": "paperback",
  "rating": 4.2
}
```

#### Update Book
```http
PUT /api/books/:id
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "price": 15.99,
  "stock": 75
}
```

#### Delete Book
```http
DELETE /api/books/:id
Authorization: Bearer <jwt_token>
```

### Bulk Upload Endpoints

#### Upload CSV File
```http
POST /api/bulk/upload
Authorization: Bearer <jwt_token>
Content-Type: multipart/form-data

csvFile: [file]
```

#### Get Upload Status
```http
GET /api/bulk/status/:uploadId
Authorization: Bearer <jwt_token>
```

#### Get Upload History
```http
GET /api/bulk/history?page=1&limit=10
Authorization: Bearer <jwt_token>
```

#### Download Sample CSV
```http
GET /api/bulk/sample-csv
Authorization: Bearer <jwt_token>
```

### Report Endpoints

#### Get Bulk Status from Redis
```http
GET /api/reports/bulk-status
Authorization: Bearer <jwt_token>
```

#### Get Statistics
```http
GET /api/reports/statistics
Authorization: Bearer <jwt_token>
```

#### Get Upload Trends
```http
GET /api/reports/trends?months=6
Authorization: Bearer <jwt_token>
```

## CSV File Format

The bulk upload expects CSV files with the following columns:

```csv
title,author,isbn,publishedYear,genre,price,description,stock,publisher,language,pages,format,rating
The Great Gatsby,F. Scott Fitzgerald,9780743273565,1925,Fiction,12.99,A classic American novel,50,Scribner,English,180,paperback,4.2
```

### Required Fields
- `title`: Book title (max 200 characters)
- `author`: Author name (max 100 characters)
- `isbn`: Valid ISBN-10 or ISBN-13
- `publishedYear`: Year between 1000 and current year
- `genre`: Book genre (max 50 characters)
- `price`: Positive number

### Optional Fields
- `description`: Book description (max 1000 characters)
- `stock`: Non-negative integer (default: 0)
- `publisher`: Publisher name (max 100 characters)
- `language`: Language (default: English)
- `pages`: Positive integer
- `format`: hardcover, paperback, ebook, or audiobook
- `rating`: Number between 0 and 5

## Cron Jobs

### Bulk Insertion Job
- **Schedule**: Every 5 minutes (`0 */5 * * * *`)
- **Function**: Processes pending CSV uploads
- **Process**: 
  1. Finds pending uploads
  2. Validates and transforms CSV data
  3. Performs bulk insertion to MongoDB
  4. Updates status in Redis
  5. Cleans up uploaded files

### Report Generation Job
- **Schedule**: Every 5 minutes (`*/5 * * * *`)
- **Function**: Generates and emails PDF reports
- **Process**:
  1. Fetches bulk insertion statuses from Redis
  2. Generates PDF reports with detailed statistics
  3. Sends email with PDF attachment
  4. Removes status from Redis after successful delivery

## Multi-User Support

The system handles multiple users concurrently:

- **User Isolation**: All data is scoped by user ID
- **Redis Keys**: Namespaced per user (`bulk_status:{userId}`)
- **Concurrent Processing**: Jobs process multiple users simultaneously
- **Error Isolation**: Failures for one user don't affect others

## Testing Multiple Users

### 1. Create Multiple Users
```bash
# User 1
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "user1", "email": "user1@example.com", "password": "password123"}'

# User 2
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "user2", "email": "user2@example.com", "password": "password123"}'
```

### 2. Upload CSV Files for Each User
```bash
# Login and get tokens for each user
TOKEN1=$(curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user1@example.com", "password": "password123"}' | jq -r '.data.token')

TOKEN2=$(curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user2@example.com", "password": "password123"}' | jq -r '.data.token')

# Upload CSV files
curl -X POST http://localhost:3000/api/bulk/upload \
  -H "Authorization: Bearer $TOKEN1" \
  -F "csvFile=@sample_books.csv"

curl -X POST http://localhost:3000/api/bulk/upload \
  -H "Authorization: Bearer $TOKEN2" \
  -F "csvFile=@sample_books_with_errors.csv"
```

### 3. Monitor Processing
```bash
# Check statuses
curl -H "Authorization: Bearer $TOKEN1" http://localhost:3000/api/reports/bulk-status
curl -H "Authorization: Bearer $TOKEN2" http://localhost:3000/api/reports/bulk-status
```

## Logging

The application uses Winston for comprehensive logging:

- **Error Log**: `logs/error.log` - Errors only
- **Combined Log**: `logs/combined.log` - All log levels
- **Cron Log**: `logs/cron.log` - Cron job activities
- **Console Output**: Development mode only

### Log Levels
- `error`: System errors and failures
- `warn`: Warning conditions
- `info`: General information and successful operations
- `debug`: Detailed debugging information

## Monitoring Cron Jobs

### Check Job Status
```http
GET /api/reports/bulk-status
GET /api/bulk/history
```

### Manual Triggers (for testing)
The cron jobs can be manually triggered through the job instances:

```javascript
// In the application code
const bulkInsertJob = require('./src/jobs/bulkInsertJob');
const reportJob = require('./src/jobs/reportJob');

// Manual triggers
await bulkInsertJob.triggerManualProcessing();
await reportJob.triggerManualProcessing();
```

## Error Handling

### Validation Errors
- Comprehensive field validation using Joi
- Detailed error messages for each field
- CSV validation with row-level error reporting

### System Errors
- Global error handler with proper HTTP status codes
- Graceful handling of database and Redis connection failures
- Retry mechanisms for email delivery

### File Upload Errors
- File size limits (10MB)
- MIME type validation (CSV only)
- Automatic cleanup of failed uploads

## Performance Optimizations

### Redis Caching
- Book data cached for 1 hour
- Query results cached for 30 minutes
- Bulk insertion statuses cached for 24 hours
- Automatic cache invalidation on data changes

### Database Indexing
- Text indexes on title, author, and description
- Single field indexes on commonly queried fields
- Compound indexes for complex queries

### Bulk Operations
- MongoDB `insertMany` with `ordered: false`
- Batch processing of large CSV files
- Memory-efficient streaming for file processing

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcryptjs with salt rounds
- **Rate Limiting**: Request rate limiting per IP
- **Input Validation**: Comprehensive input sanitization
- **CORS Configuration**: Configurable cross-origin requests
- **Helmet**: Security headers middleware

## Development Scripts

```bash
npm start          # Start production server
npm run dev        # Start development server with nodemon
npm test           # Run tests
npm run bulk-insert # Manual bulk insert job trigger
npm run report-job  # Manual report job trigger
```

## Production Deployment

### Environment Variables
Set all environment variables in production:
- Use strong JWT secrets
- Configure production database URLs
- Set up proper email credentials
- Configure appropriate cron schedules

### Process Management
Use PM2 or similar for process management:

```bash
npm install -g pm2
pm2 start src/server.js --name books-api
pm2 startup
pm2 save
```

### Database Considerations
- Enable MongoDB authentication
- Set up proper indexes
- Configure backup strategies
- Monitor performance metrics

### Redis Configuration
- Enable persistence
- Configure memory limits
- Set up monitoring
- Consider clustering for high availability

## Troubleshooting

### Common Issues

1. **Email not sending**
   - Verify Gmail App Password
   - Check firewall settings
   - Confirm SMTP configuration

2. **CSV processing fails**
   - Validate CSV format
   - Check file permissions
   - Verify upload directory exists

3. **Redis connection errors**
   - Ensure Redis server is running
   - Check Redis configuration
   - Verify network connectivity

4. **Cron jobs not running**
   - Check server timezone settings
   - Verify cron expressions
   - Review application logs

### Log Analysis
```bash
# View recent errors
tail -f logs/error.log

# Monitor cron jobs
tail -f logs/cron.log

# Check all activities
tail -f logs/combined.log
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Check the logs for error details
- Review the API documentation
- Open an issue in the repository
- Contact the development team

---

**Note**: This is a demonstration project showcasing Redis integration, bulk processing, and automated reporting in a Node.js environment. For production use, consider additional security measures, monitoring, and scaling strategies.
