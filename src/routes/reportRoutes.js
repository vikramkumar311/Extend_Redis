const express = require('express');
const BulkUpload = require('../models/BulkUpload');
const { auth } = require('../middleware/auth');
const redisService = require('../utils/redisService');
const logger = require('../utils/logger');

const router = express.Router();

// Get bulk insertion status from Redis
router.get('/bulk-status', auth, async (req, res) => {
  try {
    const status = await redisService.getBulkInsertionStatus(req.user._id.toString());
    
    if (!status) {
      return res.status(404).json({
        success: false,
        message: 'No bulk insertion status found'
      });
    }

    res.json({
      success: true,
      data: {
        status
      }
    });
  } catch (error) {
    logger.error('Get bulk status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching bulk status'
    });
  }
});

// Get all bulk insertion statuses from Redis (admin only)
router.get('/all-bulk-statuses', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const statuses = await redisService.getAllBulkInsertionStatuses();

    res.json({
      success: true,
      data: {
        statuses,
        count: statuses.length
      }
    });
  } catch (error) {
    logger.error('Get all bulk statuses error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching all bulk statuses'
    });
  }
});

// Get recent bulk upload reports
router.get('/recent', auth, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 5;

    const recentUploads = await BulkUpload.find({
      userId: req.user._id,
      status: 'completed'
    })
    .sort({ processingCompletedAt: -1 })
    .limit(limit)
    .select('originalName status totalRecords successfulRecords failedRecords processingCompletedAt reportSent successRate')
    .lean();

    res.json({
      success: true,
      data: {
        recentUploads
      }
    });
  } catch (error) {
    logger.error('Get recent reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching recent reports'
    });
  }
});

// Get upload statistics
router.get('/statistics', auth, async (req, res) => {
  try {
    const stats = await BulkUpload.aggregate([
      {
        $match: { userId: req.user._id }
      },
      {
        $group: {
          _id: null,
          totalUploads: { $sum: 1 },
          completedUploads: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          failedUploads: {
            $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
          },
          processingUploads: {
            $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] }
          },
          pendingUploads: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
          },
          totalRecordsProcessed: { $sum: '$totalRecords' },
          totalSuccessfulRecords: { $sum: '$successfulRecords' },
          totalFailedRecords: { $sum: '$failedRecords' },
          reportsEmailed: {
            $sum: { $cond: ['$reportSent', 1, 0] }
          }
        }
      }
    ]);

    const statistics = stats[0] || {
      totalUploads: 0,
      completedUploads: 0,
      failedUploads: 0,
      processingUploads: 0,
      pendingUploads: 0,
      totalRecordsProcessed: 0,
      totalSuccessfulRecords: 0,
      totalFailedRecords: 0,
      reportsEmailed: 0
    };

    // Calculate overall success rate
    if (statistics.totalRecordsProcessed > 0) {
      statistics.overallSuccessRate = parseFloat(
        ((statistics.totalSuccessfulRecords / statistics.totalRecordsProcessed) * 100).toFixed(2)
      );
    } else {
      statistics.overallSuccessRate = 0;
    }

    res.json({
      success: true,
      data: {
        statistics
      }
    });
  } catch (error) {
    logger.error('Get statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching statistics'
    });
  }
});

// Get monthly upload trends
router.get('/trends', auth, async (req, res) => {
  try {
    const months = parseInt(req.query.months) || 6;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const trends = await BulkUpload.aggregate([
      {
        $match: {
          userId: req.user._id,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          uploads: { $sum: 1 },
          totalRecords: { $sum: '$totalRecords' },
          successfulRecords: { $sum: '$successfulRecords' },
          failedRecords: { $sum: '$failedRecords' }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          uploads: 1,
          totalRecords: 1,
          successfulRecords: 1,
          failedRecords: 1,
          successRate: {
            $cond: [
              { $eq: ['$totalRecords', 0] },
              0,
              { $multiply: [{ $divide: ['$successfulRecords', '$totalRecords'] }, 100] }
            ]
          }
        }
      }
    ]);

    // Add month names for better readability
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const trendsWithNames = trends.map(trend => ({
      ...trend,
      monthName: monthNames[trend.month - 1]
    }));

    res.json({
      success: true,
      data: {
        trends: trendsWithNames
      }
    });
  } catch (error) {
    logger.error('Get trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching trends'
    });
  }
});

// Clear bulk insertion status from Redis (for testing)
router.delete('/bulk-status', auth, async (req, res) => {
  try {
    await redisService.deleteBulkInsertionStatus(req.user._id.toString());

    logger.info(`Bulk insertion status cleared for user: ${req.user.email}`);

    res.json({
      success: true,
      message: 'Bulk insertion status cleared successfully'
    });
  } catch (error) {
    logger.error('Clear bulk status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while clearing bulk status'
    });
  }
});

module.exports = router;
