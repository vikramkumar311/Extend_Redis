const express = require('express');
const Book = require('../models/Book');
const { auth } = require('../middleware/auth');
const { validate, validateQuery, bookSchema, updateBookSchema, querySchema } = require('../utils/validation');
const redisService = require('../utils/redisService');
const logger = require('../utils/logger');
const crypto = require('crypto');

const router = express.Router();

// Helper function to generate cache key for queries
const generateQueryCacheKey = (query, userId) => {
  const queryString = JSON.stringify({ ...query, userId });
  return crypto.createHash('md5').update(queryString).digest('hex');
};

// Get all books with filtering, searching, and pagination
router.get('/', auth, validateQuery(querySchema), async (req, res) => {
  try {
    const {
      page,
      limit,
      search,
      genre,
      author,
      minPrice,
      maxPrice,
      publishedYear,
      sortBy,
      sortOrder,
      format
    } = req.query;

    // Generate cache key
    const cacheKey = generateQueryCacheKey(req.query, req.user._id);
    
    // Try to get from cache first
    const cachedResult = await redisService.getCachedBooksQuery(cacheKey);
    if (cachedResult) {
      return res.json({
        success: true,
        data: cachedResult,
        cached: true
      });
    }

    // Build query
    const query = { isActive: true };
    
    // Text search
    if (search) {
      query.$text = { $search: search };
    }
    
    // Filters
    if (genre) query.genre = new RegExp(genre, 'i');
    if (author) query.author = new RegExp(author, 'i');
    if (format) query.format = format;
    if (publishedYear) query.publishedYear = publishedYear;
    
    // Price range
    if (minPrice !== undefined || maxPrice !== undefined) {
      query.price = {};
      if (minPrice !== undefined) query.price.$gte = minPrice;
      if (maxPrice !== undefined) query.price.$lte = maxPrice;
    }

    // Calculate skip
    const skip = (page - 1) * limit;

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query
    const [books, total] = await Promise.all([
      Book.find(query)
        .populate('createdBy', 'username email')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Book.countDocuments(query)
    ]);

    const result = {
      books,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalBooks: total,
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1
      }
    };

    // Cache the result
    await redisService.cacheBooksQuery(cacheKey, result, 1800); // 30 minutes

    logger.info(`Books retrieved: ${books.length} books for user ${req.user.email}`);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Get books error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching books'
    });
  }
});

// Get single book by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const bookId = req.params.id;

    // Try to get from cache first
    const cachedBook = await redisService.getCachedBook(bookId);
    if (cachedBook) {
      return res.json({
        success: true,
        data: { book: cachedBook },
        cached: true
      });
    }

    const book = await Book.findOne({ _id: bookId, isActive: true })
      .populate('createdBy', 'username email')
      .lean();

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    // Cache the book
    await redisService.cacheBook(bookId, book);

    logger.info(`Book retrieved: ${book.title} by user ${req.user.email}`);

    res.json({
      success: true,
      data: { book }
    });
  } catch (error) {
    logger.error('Get book error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching book'
    });
  }
});

// Create new book
router.post('/', auth, validate(bookSchema), async (req, res) => {
  try {
    const bookData = {
      ...req.body,
      createdBy: req.user._id
    };

    const book = new Book(bookData);
    await book.save();

    // Populate createdBy field
    await book.populate('createdBy', 'username email');

    // Cache the new book
    await redisService.cacheBook(book._id.toString(), book.toObject());

    // Invalidate books list cache
    await redisService.invalidateBooksCache();

    logger.info(`New book created: ${book.title} by user ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'Book created successfully',
      data: { book }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Book with this ISBN already exists'
      });
    }

    logger.error('Create book error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while creating book'
    });
  }
});

// Update book
router.put('/:id', auth, validate(updateBookSchema), async (req, res) => {
  try {
    const bookId = req.params.id;
    const updates = req.body;

    const book = await Book.findOneAndUpdate(
      { _id: bookId, isActive: true },
      updates,
      { new: true, runValidators: true }
    ).populate('createdBy', 'username email');

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    // Update cache
    await redisService.cacheBook(bookId, book.toObject());

    // Invalidate books list cache
    await redisService.invalidateBooksCache();

    logger.info(`Book updated: ${book.title} by user ${req.user.email}`);

    res.json({
      success: true,
      message: 'Book updated successfully',
      data: { book }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Book with this ISBN already exists'
      });
    }

    logger.error('Update book error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while updating book'
    });
  }
});

// Delete book (soft delete)
router.delete('/:id', auth, async (req, res) => {
  try {
    const bookId = req.params.id;

    const book = await Book.findOneAndUpdate(
      { _id: bookId, isActive: true },
      { isActive: false },
      { new: true }
    );

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    // Remove from cache
    await redisService.invalidateBookCache(bookId);

    // Invalidate books list cache
    await redisService.invalidateBooksCache();

    logger.info(`Book deleted: ${book.title} by user ${req.user.email}`);

    res.json({
      success: true,
      message: 'Book deleted successfully'
    });
  } catch (error) {
    logger.error('Delete book error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while deleting book'
    });
  }
});

// Get books by genre
router.get('/genre/:genre', auth, validateQuery(querySchema), async (req, res) => {
  try {
    const { genre } = req.params;
    const { page, limit, sortBy, sortOrder } = req.query;

    const cacheKey = generateQueryCacheKey({ ...req.query, genre }, req.user._id);
    
    // Try cache first
    const cachedResult = await redisService.getCachedBooksQuery(cacheKey);
    if (cachedResult) {
      return res.json({
        success: true,
        data: cachedResult,
        cached: true
      });
    }

    const query = { genre: new RegExp(genre, 'i'), isActive: true };
    const skip = (page - 1) * limit;
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const [books, total] = await Promise.all([
      Book.find(query)
        .populate('createdBy', 'username email')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Book.countDocuments(query)
    ]);

    const result = {
      books,
      genre,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalBooks: total,
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1
      }
    };

    // Cache the result
    await redisService.cacheBooksQuery(cacheKey, result, 1800);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Get books by genre error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching books by genre'
    });
  }
});

// Get books by author
router.get('/author/:author', auth, validateQuery(querySchema), async (req, res) => {
  try {
    const { author } = req.params;
    const { page, limit, sortBy, sortOrder } = req.query;

    const cacheKey = generateQueryCacheKey({ ...req.query, author }, req.user._id);
    
    // Try cache first
    const cachedResult = await redisService.getCachedBooksQuery(cacheKey);
    if (cachedResult) {
      return res.json({
        success: true,
        data: cachedResult,
        cached: true
      });
    }

    const query = { author: new RegExp(author, 'i'), isActive: true };
    const skip = (page - 1) * limit;
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const [books, total] = await Promise.all([
      Book.find(query)
        .populate('createdBy', 'username email')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Book.countDocuments(query)
    ]);

    const result = {
      books,
      author,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalBooks: total,
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1
      }
    };

    // Cache the result
    await redisService.cacheBooksQuery(cacheKey, result, 1800);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Get books by author error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching books by author'
    });
  }
});

module.exports = router;
