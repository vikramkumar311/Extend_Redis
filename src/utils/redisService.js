const redis = require('redis');
const logger = require('./logger');

class RedisService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.client = redis.createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        password: process.env.REDIS_PASSWORD || undefined
      });

      this.client.on('error', (err) => {
        logger.error('Redis Client Error:', err);
        this.isConnected = false;
      });

      this.client.on('connect', () => {
        logger.info('Redis connected');
        this.isConnected = true;
      });

      this.client.on('disconnect', () => {
        logger.warn('Redis disconnected');
        this.isConnected = false;
      });

      await this.client.connect();
      return this.client;
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  getClient() {
    if (!this.client || !this.isConnected) {
      throw new Error('Redis client not connected');
    }
    return this.client;
  }

  // Book caching methods
  async cacheBook(bookId, bookData, ttl = 3600) {
    try {
      const key = `book:${bookId}`;
      await this.client.setEx(key, ttl, JSON.stringify(bookData));
      logger.info(`Book cached: ${bookId}`);
    } catch (error) {
      logger.error('Error caching book:', error);
    }
  }

  async getCachedBook(bookId) {
    try {
      const key = `book:${bookId}`;
      const cachedData = await this.client.get(key);
      if (cachedData) {
        logger.info(`Book retrieved from cache: ${bookId}`);
        return JSON.parse(cachedData);
      }
      return null;
    } catch (error) {
      logger.error('Error retrieving cached book:', error);
      return null;
    }
  }

  async invalidateBookCache(bookId) {
    try {
      const key = `book:${bookId}`;
      await this.client.del(key);
      logger.info(`Book cache invalidated: ${bookId}`);
    } catch (error) {
      logger.error('Error invalidating book cache:', error);
    }
  }

  // Books list caching
  async cacheBooksQuery(queryKey, booksData, ttl = 1800) {
    try {
      const key = `books:${queryKey}`;
      await this.client.setEx(key, ttl, JSON.stringify(booksData));
      logger.info(`Books query cached: ${queryKey}`);
    } catch (error) {
      logger.error('Error caching books query:', error);
    }
  }

  async getCachedBooksQuery(queryKey) {
    try {
      const key = `books:${queryKey}`;
      const cachedData = await this.client.get(key);
      if (cachedData) {
        logger.info(`Books query retrieved from cache: ${queryKey}`);
        return JSON.parse(cachedData);
      }
      return null;
    } catch (error) {
      logger.error('Error retrieving cached books query:', error);
      return null;
    }
  }

  async invalidateBooksCache() {
    try {
      const keys = await this.client.keys('books:*');
      if (keys.length > 0) {
        await this.client.del(keys);
        logger.info(`Invalidated ${keys.length} books cache entries`);
      }
    } catch (error) {
      logger.error('Error invalidating books cache:', error);
    }
  }

  // Bulk insertion status methods
  async setBulkInsertionStatus(userId, status) {
    try {
      const key = `bulk_status:${userId}`;
      const statusData = {
        userId,
        successCount: status.successCount || 0,
        failureCount: status.failureCount || 0,
        timestamp: new Date().toISOString(),
        totalRecords: status.totalRecords || 0,
        errors: status.errors || [],
        uploadId: status.uploadId
      };
      
      await this.client.setEx(key, 86400, JSON.stringify(statusData)); // 24 hours TTL
      logger.info(`Bulk insertion status set for user: ${userId}`, statusData);
    } catch (error) {
      logger.error('Error setting bulk insertion status:', error);
      throw error;
    }
  }

  async getBulkInsertionStatus(userId) {
    try {
      const key = `bulk_status:${userId}`;
      const statusData = await this.client.get(key);
      if (statusData) {
        return JSON.parse(statusData);
      }
      return null;
    } catch (error) {
      logger.error('Error getting bulk insertion status:', error);
      return null;
    }
  }

  async getAllBulkInsertionStatuses() {
    try {
      const keys = await this.client.keys('bulk_status:*');
      const statuses = [];
      
      for (const key of keys) {
        const statusData = await this.client.get(key);
        if (statusData) {
          statuses.push(JSON.parse(statusData));
        }
      }
      
      return statuses;
    } catch (error) {
      logger.error('Error getting all bulk insertion statuses:', error);
      return [];
    }
  }

  async deleteBulkInsertionStatus(userId) {
    try {
      const key = `bulk_status:${userId}`;
      await this.client.del(key);
      logger.info(`Bulk insertion status deleted for user: ${userId}`);
    } catch (error) {
      logger.error('Error deleting bulk insertion status:', error);
      throw error;
    }
  }

  // General cache methods
  async set(key, value, ttl = 3600) {
    try {
      if (ttl) {
        await this.client.setEx(key, ttl, JSON.stringify(value));
      } else {
        await this.client.set(key, JSON.stringify(value));
      }
    } catch (error) {
      logger.error('Error setting cache:', error);
    }
  }

  async get(key) {
    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Error getting cache:', error);
      return null;
    }
  }

  async del(key) {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error('Error deleting cache:', error);
    }
  }

  async exists(key) {
    try {
      return await this.client.exists(key);
    } catch (error) {
      logger.error('Error checking cache existence:', error);
      return false;
    }
  }

  async flushAll() {
    try {
      await this.client.flushAll();
      logger.info('All cache cleared');
    } catch (error) {
      logger.error('Error flushing cache:', error);
    }
  }

  async close() {
    try {
      if (this.client) {
        await this.client.quit();
        this.isConnected = false;
        logger.info('Redis connection closed');
      }
    } catch (error) {
      logger.error('Error closing Redis connection:', error);
    }
  }
}

// Create singleton instance
const redisService = new RedisService();

module.exports = redisService;
