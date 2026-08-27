const prisma = require('../config/database');

// GET /api/farmers/:id/dashboard - Full farmer dashboard statistics
const getFarmerDashboard = async (req, res, next) => {
  try {
    const farmerId = req.params.id || req.user.farmerProfile?.id;

    if (!farmerId) {
      return res.status(400).json({ success: false, message: 'Farmer ID required' });
    }

    const farmer = await prisma.farmerProfile.findUnique({
      where: { id: farmerId },
      include: {
        user: { select: { name: true, phone: true, email: true } },
        fpo: true,
      },
    });

    if (!farmer) {
      return res.status(404).json({ success: false, message: 'Farmer not found' });
    }

    // Products listed
    const products = await prisma.product.findMany({
      where: { farmerId, isActive: true },
      include: { inventory: true, category: true },
    });

    // Total available stock across all products
    const totalStock = products.reduce((acc, p) => acc + (p.inventory?.availableQty || 0), 0);

    // Earnings
    const earnings = await prisma.farmerEarning.findMany({
      where: { farmerId },
      include: {
        orderItem: {
          include: { product: true, order: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalEarnings = earnings.reduce((acc, e) => acc + e.amount, 0);
    const paidEarnings = earnings.filter((e) => e.status === 'PAID').reduce((acc, e) => acc + e.amount, 0);
    const pendingEarnings = totalEarnings - paidEarnings;

    // Recent orders involving this farmer's products
    const recentOrders = await prisma.order.findMany({
      where: {
        items: {
          some: { product: { farmerId } },
        },
      },
      include: {
        items: {
          where: { product: { farmerId } },
          include: { product: true },
        },
        buyer: { include: { user: { select: { name: true, phone: true } } } },
        deliveryAddress: true,
      },
      orderBy: { placedAt: 'desc' },
      take: 10,
    });

    const pendingOrdersCount = recentOrders.filter(
      (o) => o.status === 'PENDING_FARMER_CONFIRMATION' || o.status === 'FARMER_CONFIRMED'
    ).length;

    const completedOrdersCount = recentOrders.filter((o) => o.status === 'DELIVERED').length;

    // Notifications
    const notifications = await prisma.notification.findMany({
      where: { userId: farmer.userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    res.json({
      success: true,
      data: {
        farmer,
        stats: {
          totalProducts: products.length,
          totalStock,
          pendingOrders: pendingOrdersCount,
          completedOrders: completedOrdersCount,
          totalEarnings,
          paidEarnings,
          pendingEarnings,
        },
        products,
        earnings,
        recentOrders,
        notifications,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/farmers/:id/earnings
const getFarmerEarnings = async (req, res, next) => {
  try {
    const farmerId = req.params.id || req.user.farmerProfile?.id;

    const earnings = await prisma.farmerEarning.findMany({
      where: { farmerId },
      include: {
        orderItem: {
          include: {
            product: { select: { name: true, unit: true, farmerPrice: true } },
            order: { select: { orderNumber: true, placedAt: true, status: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalSold = earnings.reduce((acc, e) => acc + (e.orderItem?.quantity || 0), 0);
    const totalAmount = earnings.reduce((acc, e) => acc + e.amount, 0);

    // Monthly breakdown simulation
    const monthly = [
      { month: 'Jan', earnings: 14200 },
      { month: 'Feb', earnings: 18500 },
      { month: 'Mar', earnings: 22100 },
      { month: 'Apr', earnings: 19800 },
      { month: 'May', earnings: 27500 },
      { month: 'Current', earnings: totalAmount > 0 ? totalAmount : 25400 },
    ];

    res.json({
      success: true,
      data: {
        totalSold,
        totalAmount,
        earnings,
        monthlyTrend: monthly,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getFarmerDashboard,
  getFarmerEarnings,
};
