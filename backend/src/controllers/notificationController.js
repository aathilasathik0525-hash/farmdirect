const prisma = require('../config/database');
const {
  createNotification,
  sendNotification,
} = require('../services/notification/notificationService');

// GET /api/notifications
const getNotifications = async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      include: {
        order: { select: { orderNumber: true, status: true, totalAmount: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: notifications.length,
      data: notifications,
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/notifications/:id/read
const markAsRead = async (req, res, next) => {
  try {
    const notification = await prisma.notification.update({
      where: { id: req.params.id },
      data: { isRead: true, readAt: new Date(), status: 'READ' },
    });

    res.json({ success: true, data: notification });
  } catch (err) {
    next(err);
  }
};

// POST /api/notifications/simulate - Manually trigger an SMS/Voice call test notification
const simulateNotification = async (req, res, next) => {
  try {
    const { channel, message, messageTamil, title } = req.body;

    const notif = await createNotification({
      userId: req.user.id,
      channel: channel || 'SMS',
      title: title || 'Order Alert Simulation',
      message: message || 'New Order: 100 kg Tomato at ₹25/kg',
      messageTamil: messageTamil || 'புதிய ஆர்டர்: 100 கிலோ தக்காளி - விலை ₹25/கிலோ',
    });

    const result = await sendNotification(notif);

    res.status(201).json({
      success: true,
      message: `Notification simulated via channel ${channel}`,
      data: notif,
      providerResponse: result,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/notifications/webhook/voice - Incoming IVR DTMF Webhook (e.g. from Exotel / Twilio / IVR gateway)
const handleVoiceWebhook = async (req, res, next) => {
  try {
    const { Digits, CallSid, From, orderId, action } = req.body;
    const pressedKey = Digits || (action === 'confirm' ? '1' : action === 'reject' ? '2' : null);

    console.log(`[VOICE IVR WEBHOOK] Incoming Call/Key: Digits=${pressedKey}, From=${From}, Order=${orderId}`);

    let message = 'Voice response recorded';
    let updatedStatus = null;

    if (orderId && pressedKey) {
      if (pressedKey === '1') {
        updatedStatus = 'FARMER_CONFIRMED';
        await prisma.order.update({
          where: { id: orderId },
          data: { status: 'FARMER_CONFIRMED' },
        });
        await prisma.orderStatusHistory.create({
          data: {
            orderId,
            status: 'FARMER_CONFIRMED',
            note: 'Farmer confirmed harvest availability via Voice IVR keypad (DTMF 1)',
            updatedBy: `Farmer IVR (${From || 'Phone'})`,
          },
        });
        message = 'Farmer confirmed harvest availability via IVR';
      } else if (pressedKey === '2') {
        updatedStatus = 'FARMER_REJECTED';
        await prisma.order.update({
          where: { id: orderId },
          data: { status: 'FARMER_REJECTED' },
        });
        await prisma.orderStatusHistory.create({
          data: {
            orderId,
            status: 'FARMER_REJECTED',
            note: 'Farmer indicated harvest unavailability via Voice IVR keypad (DTMF 2)',
            updatedBy: `Farmer IVR (${From || 'Phone'})`,
          },
        });
        message = 'Farmer indicated harvest unavailability via IVR';
      }
    }

    // Return webhook acknowledgment (JSON or TwiML/Exotel compatible)
    res.json({
      success: true,
      message,
      digitsPressed: pressedKey,
      updatedStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  simulateNotification,
  handleVoiceWebhook,
};
