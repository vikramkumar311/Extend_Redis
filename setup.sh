#!/bin/bash

# Books Management API Setup Script
echo "🚀 Setting up Books Management API..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
check_node() {
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node -v)
        print_success "Node.js is installed: $NODE_VERSION"
        
        # Check if version is 16 or higher
        NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1 | sed 's/v//')
        if [ "$NODE_MAJOR_VERSION" -lt 16 ]; then
            print_warning "Node.js version should be 16 or higher. Current: $NODE_VERSION"
        fi
    else
        print_error "Node.js is not installed. Please install Node.js 16 or higher."
        exit 1
    fi
}

# Check if MongoDB is running
check_mongodb() {
    if command -v mongod &> /dev/null; then
        print_success "MongoDB is installed"
        
        # Try to connect to MongoDB
        if mongo --eval "db.runCommand('ping').ok" localhost/test --quiet &> /dev/null; then
            print_success "MongoDB is running"
        else
            print_warning "MongoDB is installed but not running. Please start MongoDB:"
            echo "  macOS: brew services start mongodb/brew/mongodb-community"
            echo "  Linux: sudo systemctl start mongod"
            echo "  Windows: net start MongoDB"
        fi
    else
        print_error "MongoDB is not installed. Please install MongoDB 5.0 or higher."
        exit 1
    fi
}

# Check if Redis is running
check_redis() {
    if command -v redis-server &> /dev/null; then
        print_success "Redis is installed"
        
        # Try to connect to Redis
        if redis-cli ping &> /dev/null; then
            print_success "Redis is running"
        else
            print_warning "Redis is installed but not running. Please start Redis:"
            echo "  macOS: brew services start redis"
            echo "  Linux: sudo systemctl start redis"
            echo "  Windows: redis-server"
        fi
    else
        print_error "Redis is not installed. Please install Redis 6.0 or higher."
        exit 1
    fi
}

# Install npm dependencies
install_dependencies() {
    print_status "Installing npm dependencies..."
    if npm install; then
        print_success "Dependencies installed successfully"
    else
        print_error "Failed to install dependencies"
        exit 1
    fi
}

# Setup environment file
setup_env() {
    if [ ! -f .env ]; then
        print_status "Creating .env file from template..."
        cp .env.example .env
        print_success ".env file created"
        print_warning "Please configure your .env file with appropriate values:"
        echo "  - MongoDB URI"
        echo "  - Redis URL"
        echo "  - JWT Secret"
        echo "  - Email credentials"
    else
        print_success ".env file already exists"
    fi
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    directories=("logs" "uploads" "reports")
    
    for dir in "${directories[@]}"; do
        if [ ! -d "$dir" ]; then
            mkdir -p "$dir"
            print_success "Created directory: $dir"
        else
            print_success "Directory already exists: $dir"
        fi
    done
}

# Test database connections
test_connections() {
    print_status "Testing database connections..."
    
    # This will be handled by the application startup
    print_warning "Database connections will be tested when you start the application"
}

# Display next steps
show_next_steps() {
    echo ""
    echo "🎉 Setup completed!"
    echo ""
    echo "Next steps:"
    echo "1. Configure your .env file with proper values"
    echo "2. Make sure MongoDB and Redis are running"
    echo "3. Start the application:"
    echo "   npm run dev (for development)"
    echo "   npm start (for production)"
    echo ""
    echo "4. Test the API:"
    echo "   curl http://localhost:3000/health"
    echo ""
    echo "5. Upload sample CSV:"
    echo "   - Register a user via POST /api/auth/register"
    echo "   - Login to get JWT token"
    echo "   - Upload sample_books.csv via POST /api/bulk/upload"
    echo ""
    echo "📚 Check README.md for detailed API documentation"
    echo ""
}

# Main setup process
main() {
    echo "==============================================="
    echo "    Books Management API Setup"
    echo "==============================================="
    echo ""
    
    check_node
    check_mongodb
    check_redis
    install_dependencies
    setup_env
    create_directories
    test_connections
    show_next_steps
}

# Run main function
main
