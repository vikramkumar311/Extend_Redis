#!/bin/bash

# Project Structure Verification
echo "📁 Books Management API - Project Structure Verification"
echo "======================================================"

# Function to check if file exists and print status
check_file() {
    if [ -f "$1" ]; then
        echo "✅ $1"
    else
        echo "❌ $1 (MISSING)"
    fi
}

# Function to check if directory exists and print status
check_dir() {
    if [ -d "$1" ]; then
        echo "📁 $1/"
    else
        echo "❌ $1/ (MISSING)"
    fi
}

echo ""
echo "Root Files:"
check_file "package.json"
check_file ".env.example"
check_file ".env"
check_file ".gitignore"
check_file "README.md"
check_file "PROJECT_SUMMARY.md"
check_file "setup.sh"
check_file "demo.sh"
check_file "test-utils.js"
check_file "sample_books.csv"
check_file "sample_books_with_errors.csv"

echo ""
echo "Source Code Structure:"
check_dir "src"
check_file "src/server.js"

echo ""
echo "Models:"
check_dir "src/models"
check_file "src/models/User.js"
check_file "src/models/Book.js"
check_file "src/models/BulkUpload.js"

echo ""
echo "Routes:"
check_dir "src/routes"
check_file "src/routes/authRoutes.js"
check_file "src/routes/bookRoutes.js"
check_file "src/routes/bulkRoutes.js"
check_file "src/routes/reportRoutes.js"

echo ""
echo "Middleware:"
check_dir "src/middleware"
check_file "src/middleware/auth.js"
check_file "src/middleware/errorHandler.js"

echo ""
echo "Utilities:"
check_dir "src/utils"
check_file "src/utils/logger.js"
check_file "src/utils/redisService.js"
check_file "src/utils/emailService.js"
check_file "src/utils/pdfService.js"
check_file "src/utils/validation.js"

echo ""
echo "Cron Jobs:"
check_dir "src/jobs"
check_file "src/jobs/bulkInsertJob.js"
check_file "src/jobs/reportJob.js"

# Check if necessary directories will be created
echo ""
echo "Runtime Directories (created automatically):"
echo "📁 logs/ (created by application)"
echo "📁 uploads/ (created by application)"
echo "📁 reports/ (created by application)"

# Count files
echo ""
echo "Project Statistics:"
total_js_files=$(find src -name "*.js" | wc -l)
total_files=$(find . -type f -not -path "./node_modules/*" -not -path "./.git/*" | wc -l)
echo "📊 Total JavaScript files: $total_js_files"
echo "📊 Total project files: $total_files"

# Check package.json scripts
echo ""
echo "Available NPM Scripts:"
if [ -f "package.json" ]; then
    grep -A 10 '"scripts"' package.json | grep -E '^\s*"' | sed 's/,$//' | while read line; do
        echo "🚀 npm run $(echo $line | cut -d'"' -f2)"
    done
fi

echo ""
echo "======================================================"
echo "✅ Project structure verification complete!"
echo ""
echo "🚀 Ready to start:"
echo "   1. npm run dev (development mode)"
echo "   2. npm start (production mode)"
echo "   3. ./demo.sh (run demonstration)"
echo ""
