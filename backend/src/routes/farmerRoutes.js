const express = require('express');
const {
  getFarmerDashboard,
  getFarmerEarnings,
} = require('../controllers/farmerController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/:id/dashboard', getFarmerDashboard);
router.get('/dashboard', getFarmerDashboard);
router.get('/:id/earnings', getFarmerEarnings);
router.get('/earnings', getFarmerEarnings);

module.exports = router;
