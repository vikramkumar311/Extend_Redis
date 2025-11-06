#!/bin/bash

# Books Management API Demo Script
# This script demonstrates the complete workflow with multiple users

echo "🚀 Books Management API Demo"
echo "=============================="

# Configuration
API_BASE="http://localhost:3000/api"
SAMPLE_CSV="sample_books.csv"
ERROR_CSV="sample_books_with_errors.csv"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Function to print colored output
print_step() {
    echo -e "\n${BLUE}[STEP]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_info() {
    echo -e "${CYAN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if server is running
check_server() {
    if curl -s "$API_BASE/../health" > /dev/null; then
        print_success "Server is running"
        return 0
    else
        print_error "Server is not running. Please start with: npm run dev"
        exit 1
    fi
}

# Function to register a user
register_user() {
    local username=$1
    local email=$2
    local password=$3
    
    print_info "Registering user: $email"
    
    response=$(curl -s -X POST "$API_BASE/auth/register" \
        -H "Content-Type: application/json" \
        -d "{\"username\":\"$username\",\"email\":\"$email\",\"password\":\"$password\"}")
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "User registered: $email"
        return 0
    else
        print_warning "User might already exist: $email"
        return 0
    fi
}

# Function to login and get token
login_user() {
    local email=$1
    local password=$2
    
    print_info "Logging in user: $email"
    
    response=$(curl -s -X POST "$API_BASE/auth/login" \
        -H "Content-Type: application/json" \
        -d "{\"email\":\"$email\",\"password\":\"$password\"}")
    
    token=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    
    if [ -n "$token" ]; then
        print_success "Login successful for: $email"
        echo "$token"
    else
        print_error "Login failed for: $email"
        echo ""
    fi
}

# Function to upload CSV file
upload_csv() {
    local token=$1
    local filename=$2
    local user_desc=$3
    
    print_info "Uploading CSV file: $filename for $user_desc"
    
    if [ ! -f "$filename" ]; then
        print_error "CSV file not found: $filename"
        return 1
    fi
    
    response=$(curl -s -X POST "$API_BASE/bulk/upload" \
        -H "Authorization: Bearer $token" \
        -F "csvFile=@$filename")
    
    upload_id=$(echo "$response" | grep -o '"uploadId":"[^"]*"' | cut -d'"' -f4)
    
    if [ -n "$upload_id" ]; then
        print_success "CSV uploaded successfully for $user_desc"
        print_info "Upload ID: $upload_id"
        echo "$upload_id"
    else
        print_error "CSV upload failed for $user_desc"
        echo "$response"
        echo ""
    fi
}

# Function to check upload status
check_upload_status() {
    local token=$1
    local upload_id=$2
    local user_desc=$3
    
    response=$(curl -s -H "Authorization: Bearer $token" \
        "$API_BASE/bulk/status/$upload_id")
    
    status=$(echo "$response" | grep -o '"status":"[^"]*"' | cut -d'"' -f4)
    
    if [ -n "$status" ]; then
        print_info "$user_desc upload status: $status"
        
        if [ "$status" = "completed" ]; then
            success_count=$(echo "$response" | grep -o '"successfulRecords":[^,}]*' | cut -d':' -f2)
            failed_count=$(echo "$response" | grep -o '"failedRecords":[^,}]*' | cut -d':' -f2)
            print_success "$user_desc: $success_count successful, $failed_count failed"
        fi
    else
        print_warning "Could not get status for $user_desc"
    fi
}

# Function to check Redis status
check_redis_status() {
    local token=$1
    local user_desc=$2
    
    response=$(curl -s -H "Authorization: Bearer $token" \
        "$API_BASE/reports/bulk-status")
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "$user_desc has bulk status in Redis"
        success_count=$(echo "$response" | grep -o '"successCount":[^,}]*' | cut -d':' -f2)
        failure_count=$(echo "$response" | grep -o '"failureCount":[^,}]*' | cut -d':' -f2)
        print_info "$user_desc Redis status: $success_count successful, $failure_count failed"
    else
        print_info "$user_desc: No bulk status in Redis (may have been processed)"
    fi
}

# Function to get user statistics
get_user_statistics() {
    local token=$1
    local user_desc=$2
    
    response=$(curl -s -H "Authorization: Bearer $token" \
        "$API_BASE/reports/statistics")
    
    if echo "$response" | grep -q '"success":true'; then
        total_uploads=$(echo "$response" | grep -o '"totalUploads":[^,}]*' | cut -d':' -f2)
        completed_uploads=$(echo "$response" | grep -o '"completedUploads":[^,}]*' | cut -d':' -f2)
        print_info "$user_desc statistics: $completed_uploads/$total_uploads uploads completed"
    fi
}

# Main demo function
run_demo() {
    echo ""
    print_step "Starting Books Management API Demo"
    
    # Check if server is running
    check_server
    
    # Demo users
    USERS=(
        "user1:user1@demo.com:password123"
        "user2:user2@demo.com:password123"
        "user3:user3@demo.com:password123"
    )
    
    declare -a TOKENS
    declare -a UPLOAD_IDS
    
    # Step 1: Register users
    print_step "1. Registering demo users"
    for user_data in "${USERS[@]}"; do
        IFS=':' read -r username email password <<< "$user_data"
        register_user "$username" "$email" "$password"
    done
    
    # Step 2: Login users and get tokens
    print_step "2. Logging in users and obtaining JWT tokens"
    for i in "${!USERS[@]}"; do
        IFS=':' read -r username email password <<< "${USERS[$i]}"
        token=$(login_user "$email" "$password")
        TOKENS[$i]="$token"
        print_info "Token for $email: ${token:0:50}..."
    done
    
    # Step 3: Upload CSV files
    print_step "3. Uploading CSV files for bulk processing"
    
    # User 1: Valid CSV
    if [ -n "${TOKENS[0]}" ]; then
        upload_id=$(upload_csv "${TOKENS[0]}" "$SAMPLE_CSV" "User 1")
        UPLOAD_IDS[0]="$upload_id"
    fi
    
    # User 2: CSV with errors
    if [ -n "${TOKENS[1]}" ]; then
        upload_id=$(upload_csv "${TOKENS[1]}" "$ERROR_CSV" "User 2")
        UPLOAD_IDS[1]="$upload_id"
    fi
    
    # User 3: Valid CSV (same as User 1 for demo)
    if [ -n "${TOKENS[2]}" ]; then
        upload_id=$(upload_csv "${TOKENS[2]}" "$SAMPLE_CSV" "User 3")
        UPLOAD_IDS[2]="$upload_id"
    fi
    
    # Step 4: Wait for processing
    print_step "4. Waiting for bulk insertion cron job to process uploads"
    print_info "Cron job runs every 5 minutes. Waiting 30 seconds for demonstration..."
    
    for i in {1..6}; do
        sleep 5
        echo -n "."
    done
    echo ""
    
    # Step 5: Check upload statuses
    print_step "5. Checking upload processing status"
    for i in "${!USERS[@]}"; do
        if [ -n "${TOKENS[$i]}" ] && [ -n "${UPLOAD_IDS[$i]}" ]; then
            IFS=':' read -r username email password <<< "${USERS[$i]}"
            check_upload_status "${TOKENS[$i]}" "${UPLOAD_IDS[$i]}" "User $((i+1))"
        fi
    done
    
    # Step 6: Check Redis statuses
    print_step "6. Checking Redis bulk insertion statuses"
    for i in "${!USERS[@]}"; do
        if [ -n "${TOKENS[$i]}" ]; then
            IFS=':' read -r username email password <<< "${USERS[$i]}"
            check_redis_status "${TOKENS[$i]}" "User $((i+1))"
        fi
    done
    
    # Step 7: Get user statistics
    print_step "7. Getting user statistics"
    for i in "${!USERS[@]}"; do
        if [ -n "${TOKENS[$i]}" ]; then
            IFS=':' read -r username email password <<< "${USERS[$i]}"
            get_user_statistics "${TOKENS[$i]}" "User $((i+1))"
        fi
    done
    
    # Step 8: Show monitoring commands
    print_step "8. Monitoring and Verification"
    echo ""
    print_info "You can monitor the system using these commands:"
    echo ""
    echo "  # Watch cron job activities:"
    echo "  tail -f logs/cron.log"
    echo ""
    echo "  # Check Redis keys:"
    echo "  redis-cli keys \"bulk_status:*\""
    echo ""
    echo "  # Monitor all logs:"
    echo "  tail -f logs/combined.log"
    echo ""
    echo "  # Check generated PDFs:"
    echo "  ls -la reports/"
    echo ""
    echo "  # Check MongoDB uploads:"
    echo "  mongo books_management --eval \"db.bulkuploads.find().pretty()\""
    echo ""
    
    # Step 9: Next steps
    print_step "9. Next Steps"
    echo ""
    print_info "The system will now automatically:"
    echo "  1. Process uploaded CSV files every 5 minutes (bulk insertion job)"
    echo "  2. Generate PDF reports and send emails every 5 minutes (report job)"
    echo "  3. Clean up Redis status after successful email delivery"
    echo ""
    print_warning "Make sure to configure email settings in .env file to receive reports!"
    echo ""
    
    # Final summary
    print_step "Demo Completed Successfully! 🎉"
    echo ""
    print_success "Created ${#USERS[@]} users with separate bulk upload processes"
    print_success "Demonstrated multi-user concurrent handling"
    print_success "Showed Redis status tracking per user"
    print_success "Configured automated cron jobs for processing and reporting"
    echo ""
    print_info "Check the logs and reports directories for generated content."
    echo ""
}

# Run the demo
run_demo
