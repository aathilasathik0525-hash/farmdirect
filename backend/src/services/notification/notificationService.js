// Notification Service Abstraction
// Allows plugging in real providers (Twilio, MSG91, Exotel) via env vars

const prisma = require('../../config/database');

// ── Provider Interface ────────────────────────────────────────────────────────

class SMSProvider {
  async send(phone, message) { throw new Error('Not implemented'); }
}

class VoiceProvider {
  async call(phone, message) { throw new Error('Not implemented'); }
}

// ── Mock Providers (Development) ──────────────────────────────────────────────

class MockSMSProvider extends SMSProvider {
  async send(phone, message) {
    console.log(`[MOCK SMS] To: ${phone}\nMessage: ${message}`);
    return { success: true, provider: 'mock', messageId: `mock_sms_${Date.now()}` };
  }
}

class MockVoiceProvider extends VoiceProvider {
  async call(phone, message) {
    console.log(`[MOCK VOICE CALL] To: ${phone}\nMessage: ${message}`);
    return { success: true, provider: 'mock', callId: `mock_call_${Date.now()}` };
  }
}

// ── MSG91 SMS Provider ────────────────────────────────────────────────────────

class MSG91SMSProvider extends SMSProvider {
  async send(phone, message) {
    // Plug in MSG91 API here
    // const axios = require('axios');
    // await axios.post('https://api.msg91.com/api/v5/flow/', { ...payload });
    console.log(`[MSG91 SMS] Would send to: ${phone}`);
    return { success: true, provider: 'msg91' };
  }
}

// ── Exotel Voice Provider ─────────────────────────────────────────────────────

class ExotelVoiceProvider extends VoiceProvider {
  async call(phone, message) {
    // Plug in Exotel API here
    console.log(`[EXOTEL VOICE] Would call: ${phone}`);
    return { success: true, provider: 'exotel' };
  }
}

// ── Provider Factory ──────────────────────────────────────────────────────────

function getSMSProvider() {
  const provider = process.env.SMS_PROVIDER || 'mock';
  switch (provider) {
    case 'msg91': return new MSG91SMSProvider();
    case 'twilio': return new MockSMSProvider(); // Placeholder - add TwilioSMSProvider
    default: return new MockSMSProvider();
  }
}

function getVoiceProvider() {
  const provider = process.env.VOICE_PROVIDER || 'mock';
  switch (provider) {
    case 'exotel': return new ExotelVoiceProvider();
    case 'twilio': return new MockVoiceProvider(); // Placeholder
    default: return new MockVoiceProvider();
  }
}

// ── Notification Service ──────────────────────────────────────────────────────

const smsProvider = getSMSProvider();
const voiceProvider = getVoiceProvider();

async function createNotification({
  userId,
  orderId = null,
  senderId = null,
  channel,
  title,
  message,
  messageTamil = null,
  metadata = null,
}) {
  const notification = await prisma.notification.create({
    data: {
      userId,
      orderId,
      senderId,
      channel,
      title,
      message,
      messageTamil,
      metadata: metadata ? JSON.stringify(metadata) : null,
      status: 'PENDING',
    },
  });
  return notification;
}

async function sendNotification(notification) {
  try {
    const user = await prisma.user.findUnique({ where: { id: notification.userId } });
    if (!user) return;

    let result = null;

    if (notification.channel === 'SMS') {
      result = await smsProvider.send(user.phone, notification.message);
    } else if (notification.channel === 'VOICE') {
      result = await voiceProvider.call(user.phone, notification.messageTamil || notification.message);
    }

    await prisma.notification.update({
      where: { id: notification.id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
      },
    });

    return result;
  } catch (err) {
    console.error('Notification send error:', err);
    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: 'FAILED' },
    });
  }
}

// ── Event Handlers ────────────────────────────────────────────────────────────

async function notifyNewOrder(order) {
  // Notify each farmer whose product is in the order
  const orderWithItems = await prisma.order.findUnique({
    where: { id: order.id },
    include: {
      items: {
        include: {
          product: {
            include: {
              farmer: { include: { user: true } },
            },
          },
        },
      },
      buyer: { include: { user: true } },
    },
  });

  if (!orderWithItems) return;

  const farmersSeen = new Set();

  for (const item of orderWithItems.items) {
    const farmer = item.product.farmer;
    if (farmersSeen.has(farmer.id)) continue;
    farmersSeen.add(farmer.id);

    const totalQty = orderWithItems.items
      .filter(i => i.product.farmerId === farmer.id)
      .reduce((sum, i) => sum + i.quantity, 0);

    const totalAmount = orderWithItems.items
      .filter(i => i.product.farmerId === farmer.id)
      .reduce((sum, i) => sum + i.totalFarmerAmount, 0);

    const msg = `New Order Received:\nOrder #${order.orderNumber}\n${item.product.name}: ${totalQty} ${item.unit}\nFarmer Price: ₹${item.farmerPrice}/${item.unit}\nTotal: ₹${totalAmount.toFixed(0)}\nPlease confirm availability.`;

    const msgTamil = `புதிய ஆர்டர் வந்துள்ளது.\nஆர்டர் #${order.orderNumber}\n${item.product.name}: ${totalQty} ${item.unit}\nவிலை: ₹${item.farmerPrice}/${item.unit}\nமொத்தம்: ₹${totalAmount.toFixed(0)}\nஆர்டரை உறுதிப்படுத்த 1 அழுத்தவும்.`;

    // In-app
    const inAppNotif = await createNotification({
      userId: farmer.userId,
      orderId: order.id,
      channel: 'IN_APP',
      title: 'New Order Received',
      message: msg,
      messageTamil: msgTamil,
    });
    await sendNotification(inAppNotif);

    // SMS
    const smsNotif = await createNotification({
      userId: farmer.userId,
      orderId: order.id,
      channel: 'SMS',
      title: 'New Order',
      message: msg,
      messageTamil: msgTamil,
    });
    await sendNotification(smsNotif);

    // Voice
    const voiceNotif = await createNotification({
      userId: farmer.userId,
      orderId: order.id,
      channel: 'VOICE',
      title: 'New Order - Voice Call',
      message: msg,
      messageTamil: msgTamil,
    });
    await sendNotification(voiceNotif);
  }
}

async function notifyOrderStatusChange(order, newStatus) {
  const orderFull = await prisma.order.findUnique({
    where: { id: order.id },
    include: {
      buyer: { include: { user: true } },
    },
  });
  if (!orderFull) return;

  const statusMessages = {
    FARMER_CONFIRMED: 'Your order has been confirmed by the farmer.',
    FPO_ASSIGNED: 'Your order has been assigned to an FPO for collection.',
    COLLECTION_SCHEDULED: 'Produce collection has been scheduled.',
    COLLECTED: 'Produce has been collected from the farm.',
    PACKED: 'Your order has been packed and is ready for dispatch.',
    IN_TRANSIT: 'Your order is now in transit.',
    OUT_FOR_DELIVERY: 'Your order is out for delivery!',
    DELIVERED: 'Your order has been delivered successfully!',
    CANCELLED: 'Your order has been cancelled.',
    FARMER_REJECTED: 'A product in your order could not be fulfilled by the farmer.',
  };

  const message = statusMessages[newStatus] || `Order status updated to ${newStatus}`;

  const notif = await createNotification({
    userId: orderFull.buyer.userId,
    orderId: order.id,
    channel: 'IN_APP',
    title: `Order #${order.orderNumber} Update`,
    message,
  });
  await sendNotification(notif);
}

async function notifyPaymentReceived(order, amount) {
  const orderFull = await prisma.order.findUnique({
    where: { id: order.id },
    include: {
      items: {
        include: {
          product: { include: { farmer: { include: { user: true } } } },
        },
      },
    },
  });
  if (!orderFull) return;

  const farmersSeen = new Set();
  for (const item of orderFull.items) {
    const farmer = item.product.farmer;
    if (farmersSeen.has(farmer.id)) continue;
    farmersSeen.add(farmer.id);

    const earningAmount = orderFull.items
      .filter(i => i.product.farmerId === farmer.id)
      .reduce((sum, i) => sum + i.totalFarmerAmount, 0);

    const notif = await createNotification({
      userId: farmer.userId,
      orderId: order.id,
      channel: 'IN_APP',
      title: 'Payment Received',
      message: `Payment confirmed for Order #${order.orderNumber}. Your earnings: ₹${earningAmount.toFixed(0)}`,
    });
    await sendNotification(notif);
  }
}

module.exports = {
  createNotification,
  sendNotification,
  notifyNewOrder,
  notifyOrderStatusChange,
  notifyPaymentReceived,
};
