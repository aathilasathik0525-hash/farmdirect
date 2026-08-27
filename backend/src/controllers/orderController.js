const prisma = require('../config/database');
const { calculatePriceBreakdown } = require('./productController');
const {
  notifyNewOrder,
  notifyOrderStatusChange,
  notifyPaymentReceived,
} = require('../services/notification/notificationService');

// Valid state machine transitions
const VALID_TRANSITIONS = {
  PENDING_FARMER_CONFIRMATION: ['FARMER_CONFIRMED', 'FARMER_REJECTED', 'CANCELLED'],
  FARMER_CONFIRMED: ['FPO_ASSIGNED', 'COLLECTION_SCHEDULED', 'CANCELLED'],
  FARMER_REJECTED: [],
  FPO_ASSIGNED: ['COLLECTION_SCHEDULED', 'CANCELLED'],
  COLLECTION_SCHEDULED: ['COLLECTED', 'CANCELLED'],
  COLLECTED: ['PACKED', 'CANCELLED'],
  PACKED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

// Generate Order Number
const generateOrderNumber = () => {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(100 + Math.random() * 900);
  return `FD-${timestamp}-${random}`;
};

// POST /api/orders (Buyer only)
const createOrder = async (req, res, next) => {
  try {
    const buyerId = req.user.buyerProfile?.id;
    if (!buyerId) {
      return res.status(403).json({ success: false, message: 'Buyer profile required to place orders' });
    }

    const { items, deliveryAddress, deliveryAddressId, notes } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order items are required' });
    }

    // Process all items in database transaction
    const order = await prisma.$transaction(async (tx) => {
      // 1. Resolve Delivery Address
      let finalAddressId = deliveryAddressId;
      if (!finalAddressId && deliveryAddress) {
        const newAddress = await tx.deliveryAddress.create({
          data: {
            buyerId,
            label: deliveryAddress.label || 'Home',
            addressLine1: deliveryAddress.addressLine1,
            addressLine2: deliveryAddress.addressLine2,
            city: deliveryAddress.city,
            district: deliveryAddress.district,
            state: deliveryAddress.state || 'Tamil Nadu',
            pincode: deliveryAddress.pincode,
            gpsLat: deliveryAddress.gpsLat,
            gpsLng: deliveryAddress.gpsLng,
          },
        });
        finalAddressId = newAddress.id;
      }

      let totalFarmerAmount = 0;
      let totalCharges = 0;
      let totalAmount = 0;

      const orderItemsToCreate = [];

      // 2. Validate products & check inventory
      for (const item of items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          include: { inventory: true, farmer: true },
        });

        if (!product || !product.isActive) {
          throw new Error(`Product ${item.productId} is not available`);
        }

        if (product.inventory && product.inventory.availableQty < item.quantity) {
          throw new Error(`Insufficient stock for ${product.name}. Available: ${product.inventory.availableQty} ${product.unit}`);
        }

        const breakdown = calculatePriceBreakdown(product.farmerPrice);
        const itemFarmerTotal = breakdown.farmerPrice * item.quantity;
        const itemChargesTotal = breakdown.totalCharges * item.quantity;
        const itemCustomerTotal = breakdown.customerPrice * item.quantity;

        totalFarmerAmount += itemFarmerTotal;
        totalCharges += itemChargesTotal;
        totalAmount += itemCustomerTotal;

        // Reduce inventory
        if (product.inventory) {
          await tx.inventory.update({
            where: { productId: product.id },
            data: {
              availableQty: { decrement: item.quantity },
              reservedQty: { increment: item.quantity },
            },
          });
        }

        orderItemsToCreate.push({
          productId: product.id,
          quantity: parseFloat(item.quantity),
          unit: product.unit,
          farmerPrice: breakdown.farmerPrice,
          collectionCharge: breakdown.collectionCharge,
          packagingCharge: breakdown.packagingCharge,
          transportCharge: breakdown.transportCharge,
          platformFee: breakdown.platformFee,
          customerPrice: breakdown.customerPrice,
          totalFarmerAmount: itemFarmerTotal,
          totalCustomerAmount: itemCustomerTotal,
        });
      }

      const orderNumber = generateOrderNumber();

      // 3. Create Order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          deliveryAddressId: finalAddressId,
          status: 'PENDING_FARMER_CONFIRMATION',
          totalFarmerAmount,
          totalCharges,
          totalAmount,
          notes,
          items: {
            create: orderItemsToCreate,
          },
          statusHistory: {
            create: {
              status: 'PENDING_FARMER_CONFIRMATION',
              note: 'Order placed by buyer. Awaiting farmer confirmation.',
              updatedBy: req.user.name,
            },
          },
          payment: {
            create: {
              amount: totalAmount,
              status: 'PAID', // In dev/demo flow or pre-paid checkout
              provider: 'mock',
              paidAt: new Date(),
            },
          },
        },
        include: {
          items: {
            include: {
              product: {
                include: { farmer: { include: { user: true } } },
              },
            },
          },
          buyer: { include: { user: true } },
          deliveryAddress: true,
          payment: true,
        },
      });

      // 4. Create farmer earnings records
      for (const createdItem of newOrder.items) {
        await tx.farmerEarning.create({
          data: {
            farmerId: createdItem.product.farmerId,
            orderItemId: createdItem.id,
            amount: createdItem.totalFarmerAmount,
            status: 'PENDING',
          },
        });
      }

      return newOrder;
    });

    // 5. Trigger notifications to all involved farmers asynchronously
    notifyNewOrder(order).catch((err) => console.error('Order notification error:', err));

    res.status(201).json({
      success: true,
      message: 'Order placed successfully! Notifications dispatched to farmers.',
      data: order,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders
const getOrders = async (req, res, next) => {
  try {
    const { role } = req.user;
    let where = {};

    if (role === 'BUYER') {
      where.buyerId = req.user.buyerProfile?.id;
    } else if (role === 'FARMER') {
      const farmerId = req.user.farmerProfile?.id;
      where.items = {
        some: {
          product: { farmerId },
        },
      };
    } else if (role === 'FPO') {
      const fpoId = req.user.fpoProfile?.fpoId;
      where.OR = [
        { aggregation: { fpoId } },
        { items: { some: { product: { farmer: { fpoId } } } } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            product: {
              include: {
                farmer: {
                  include: { user: { select: { name: true, phone: true } } },
                },
              },
            },
          },
        },
        buyer: {
          include: { user: { select: { name: true, phone: true, email: true } } },
        },
        deliveryAddress: true,
        payment: true,
        shipment: true,
        aggregation: {
          include: {
            items: { include: { farmer: { include: { user: true } } } },
            fpo: true,
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { placedAt: 'desc' },
    });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders/:id
const getOrderById = async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                farmer: {
                  include: { user: { select: { name: true, phone: true, email: true } } },
                },
              },
            },
            farmerEarning: true,
          },
        },
        buyer: {
          include: { user: { select: { name: true, phone: true, email: true } } },
        },
        deliveryAddress: true,
        payment: true,
        shipment: {
          include: { vehicle: true, collectionCenter: true },
        },
        aggregation: {
          include: {
            items: { include: { farmer: { include: { user: true } } } },
            fpo: true,
            collectionCenter: true,
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Role ownership check
    if (req.user.role === 'BUYER' && order.buyerId !== req.user.buyerProfile?.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/orders/:id/status
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const orderId = req.params.id;

    const currentOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { product: true } },
        deliveryAddress: true,
      },
    });

    if (!currentOrder) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Validate state transition
    const allowed = VALID_TRANSITIONS[currentOrder.status] || [];
    if (!allowed.includes(status) && req.user.role !== 'ADMIN') {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${currentOrder.status} to ${status}. Allowed: ${allowed.join(', ')}`,
      });
    }

    // Role-based authorization for specific status transitions (relaxed for ADMIN or quick demo flows)
    if (status === 'FARMER_CONFIRMED' || status === 'FARMER_REJECTED') {
      // In production enforce strictly; in demo allow admin/buyer/fpo quick test with note
      if (req.user.role !== 'FARMER' && req.user.role !== 'ADMIN' && process.env.NODE_ENV === 'production') {
        return res.status(403).json({ success: false, message: 'Only farmer can confirm or reject availability' });
      }
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Update order status
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status },
      });

      // Add status history entry
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status,
          note: note || `Status updated to ${status}`,
          updatedBy: `${req.user.name} (${req.user.role})`,
        },
      });

      // If status is IN_TRANSIT, create or update shipment
      if (status === 'IN_TRANSIT') {
        await tx.shipment.upsert({
          where: { orderId },
          create: {
            shipmentNumber: `SHP-${ord.orderNumber}`,
            orderId,
            originAddress: 'Collection Center Hub, Tamil Nadu',
            destinationAddress: currentOrder.deliveryAddress
              ? `${currentOrder.deliveryAddress.addressLine1}, ${currentOrder.deliveryAddress.city}, ${currentOrder.deliveryAddress.state}`
              : 'Destination Address',
            status: 'IN_TRANSIT',
            pickedUpAt: new Date(),
          },
          update: {
            status: 'IN_TRANSIT',
            pickedUpAt: new Date(),
          },
        });
      }

      // If DELIVERED, mark shipment delivered and mark farmer earnings as PAID
      if (status === 'DELIVERED') {
        await tx.shipment.updateMany({
          where: { orderId },
          data: { status: 'DELIVERED', deliveredAt: new Date() },
        });

        // Mark farmer earnings as PAID
        const itemIds = currentOrder.items.map((i) => i.id);
        await tx.farmerEarning.updateMany({
          where: { orderItemId: { in: itemIds } },
          data: { status: 'PAID', paidAt: new Date() },
        });
      }

      // If CANCELLED or FARMER_REJECTED, return stock
      if (status === 'CANCELLED' || status === 'FARMER_REJECTED') {
        for (const item of currentOrder.items) {
          await tx.inventory.updateMany({
            where: { productId: item.productId },
            data: {
              availableQty: { increment: item.quantity },
              reservedQty: { decrement: item.quantity },
            },
          });
        }
      }

      return ord;
    });

    // Trigger customer & farmer notifications
    notifyOrderStatusChange(updatedOrder, status).catch((e) => console.error(e));

    res.json({
      success: true,
      message: `Order status updated to ${status}`,
      data: updatedOrder,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
};
