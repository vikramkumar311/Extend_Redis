const Joi = require('joi');

// User validation schemas
const registerSchema = Joi.object({
  username: Joi.string().min(3).max(30).required().messages({
    'string.min': 'Username must be at least 3 characters long',
    'string.max': 'Username cannot exceed 30 characters',
    'any.required': 'Username is required'
  }),
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  }),
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password must be at least 6 characters long',
    'any.required': 'Password is required'
  })
});

const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  }),
  password: Joi.string().required().messages({
    'any.required': 'Password is required'
  })
});

// Book validation schemas
const bookSchema = Joi.object({
  title: Joi.string().max(200).required().messages({
    'string.max': 'Title cannot exceed 200 characters',
    'any.required': 'Title is required'
  }),
  author: Joi.string().max(100).required().messages({
    'string.max': 'Author name cannot exceed 100 characters',
    'any.required': 'Author is required'
  }),
  isbn: Joi.string().pattern(/^(?:\d{9}[\dX]|\d{13})$/).required().messages({
    'string.pattern.base': 'Please provide a valid ISBN (10 or 13 digits)',
    'any.required': 'ISBN is required'
  }),
  publishedYear: Joi.number().integer().min(1000).max(new Date().getFullYear()).required().messages({
    'number.min': 'Published year must be at least 1000',
    'number.max': `Published year cannot be more than ${new Date().getFullYear()}`,
    'any.required': 'Published year is required'
  }),
  genre: Joi.string().max(50).required().messages({
    'string.max': 'Genre cannot exceed 50 characters',
    'any.required': 'Genre is required'
  }),
  price: Joi.number().min(0).required().messages({
    'number.min': 'Price cannot be negative',
    'any.required': 'Price is required'
  }),
  description: Joi.string().max(1000).allow('').messages({
    'string.max': 'Description cannot exceed 1000 characters'
  }),
  stock: Joi.number().integer().min(0).default(0).messages({
    'number.min': 'Stock cannot be negative'
  }),
  publisher: Joi.string().max(100).allow('').messages({
    'string.max': 'Publisher name cannot exceed 100 characters'
  }),
  language: Joi.string().max(50).default('English').messages({
    'string.max': 'Language cannot exceed 50 characters'
  }),
  pages: Joi.number().integer().min(1).messages({
    'number.min': 'Pages must be at least 1'
  }),
  format: Joi.string().valid('hardcover', 'paperback', 'ebook', 'audiobook').default('paperback'),
  rating: Joi.number().min(0).max(5).default(0).messages({
    'number.min': 'Rating cannot be less than 0',
    'number.max': 'Rating cannot be more than 5'
  })
});

const updateBookSchema = Joi.object({
  title: Joi.string().max(200).messages({
    'string.max': 'Title cannot exceed 200 characters'
  }),
  author: Joi.string().max(100).messages({
    'string.max': 'Author name cannot exceed 100 characters'
  }),
  isbn: Joi.string().pattern(/^(?:\d{9}[\dX]|\d{13})$/).messages({
    'string.pattern.base': 'Please provide a valid ISBN (10 or 13 digits)'
  }),
  publishedYear: Joi.number().integer().min(1000).max(new Date().getFullYear()).messages({
    'number.min': 'Published year must be at least 1000',
    'number.max': `Published year cannot be more than ${new Date().getFullYear()}`
  }),
  genre: Joi.string().max(50).messages({
    'string.max': 'Genre cannot exceed 50 characters'
  }),
  price: Joi.number().min(0).messages({
    'number.min': 'Price cannot be negative'
  }),
  description: Joi.string().max(1000).allow('').messages({
    'string.max': 'Description cannot exceed 1000 characters'
  }),
  stock: Joi.number().integer().min(0).messages({
    'number.min': 'Stock cannot be negative'
  }),
  publisher: Joi.string().max(100).allow('').messages({
    'string.max': 'Publisher name cannot exceed 100 characters'
  }),
  language: Joi.string().max(50).messages({
    'string.max': 'Language cannot exceed 50 characters'
  }),
  pages: Joi.number().integer().min(1).messages({
    'number.min': 'Pages must be at least 1'
  }),
  format: Joi.string().valid('hardcover', 'paperback', 'ebook', 'audiobook'),
  rating: Joi.number().min(0).max(5).messages({
    'number.min': 'Rating cannot be less than 0',
    'number.max': 'Rating cannot be more than 5'
  })
}).min(1).messages({
  'object.min': 'At least one field must be provided for update'
});

// Query validation schemas
const querySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow(''),
  genre: Joi.string().allow(''),
  author: Joi.string().allow(''),
  minPrice: Joi.number().min(0),
  maxPrice: Joi.number().min(0),
  publishedYear: Joi.number().integer().min(1000).max(new Date().getFullYear()),
  sortBy: Joi.string().valid('title', 'author', 'price', 'publishedYear', 'createdAt', 'rating').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  format: Joi.string().valid('hardcover', 'paperback', 'ebook', 'audiobook')
});

// Validation middleware
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errorMessages = error.details.map(detail => detail.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errorMessages
      });
    }

    req.body = value;
    next();
  };
};

const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errorMessages = error.details.map(detail => detail.message);
      return res.status(400).json({
        success: false,
        message: 'Query validation error',
        errors: errorMessages
      });
    }

    req.query = value;
    next();
  };
};

module.exports = {
  registerSchema,
  loginSchema,
  bookSchema,
  updateBookSchema,
  querySchema,
  validate,
  validateQuery
};
