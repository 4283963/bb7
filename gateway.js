const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const CONFIG_DIR = path.join(__dirname, 'config');
const contacts = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'contacts.json'), 'utf8'));
const notificationConfig = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'notification-config.json'), 'utf8'));

const notificationQueue = [];
const MAX_QUEUE_SIZE = 1000;
const sentNotifications = new Map();
const activeCriticalAlerts = new Map();

const server = http.createServer(app);
const wss = new WebSocket.Server({
  server,
  clientTracking: true,
  pingInterval: 30000,
  pingTimeout: 10000
});

const SENSOR_DATA_BUFFER = new Map();
const MAX_BUFFER_SIZE = 600;

const pythonClients = new Set();
const frontendClients = new Set();

function removeClient(ws) {
  pythonClients.delete(ws);
  frontendClients.delete(ws);
}

function registerClient(ws, clientType) {
  removeClient(ws);
  ws._clientType = clientType;
  if (clientType === 'python') {
    pythonClients.add(ws);
  } else if (clientType === 'frontend') {
    frontendClients.add(ws);
    sendInitialData(ws);
    sendNotificationQueueState(ws);
  }
}

function getContactInfo(outletId) {
  return contacts[outletId] || null;
}

function generateNotificationMessage(alert, contactInfo) {
  const outletName = contactInfo?.outletName || `排污口 ${alert.outletId}`;
  const alertTypes = (alert.alertType || []).map(t => 
    t === 'ph' ? '酸碱度' : t === 'heavy_metal' ? '重金属' : t
  ).join('、');
  
  const level = alert.criticalLevel || 'warning';
  const levelText = level === 'critical' ? '【极度危险】' : level === 'warning' ? '【警告】' : '';
  
  return {
    title: `${levelText}${outletName}水质异常警报`,
    content: `${outletName}检测到${alertTypes}异常超标！\n` +
             `当前数值: pH=${alert.ph?.toFixed(2) || 'N/A'}, 重金属=${alert.heavyMetal?.toFixed(4) || 'N/A'} mg/L\n` +
             `上升斜率: pH=${alert.phSlope?.toFixed(4) || 'N/A'}, 重金属=${alert.heavyMetalSlope?.toFixed(6) || 'N/A'}/秒\n` +
             `持续时间: ${alert.continuousRisingMinutes || 0} 分钟\n` +
             `紧急处理方案: ${contactInfo?.emergencyPlan?.level1 || '请立即排查'}`,
    manager: contactInfo?.manager,
    backupManager: contactInfo?.backupManager,
    emergencyPlan: contactInfo?.emergencyPlan
  };
}

function addToNotificationQueue(alert) {
  const contactInfo = getContactInfo(alert.outletId);
  if (!contactInfo) {
    console.error(`No contact info found for outlet ${alert.outletId}`);
    return null;
  }

  const message = generateNotificationMessage(alert, contactInfo);
  const notificationId = `${alert.outletId}-${alert.timestamp}-${alert.criticalLevel || 'warning'}`;
  
  if (sentNotifications.has(notificationId)) {
    return null;
  }

  const notification = {
    id: notificationId,
    outletId: alert.outletId,
    outletName: contactInfo.outletName,
    criticalLevel: alert.criticalLevel || 'warning',
    alertType: alert.alertType,
    message: message,
    recipients: [],
    status: 'pending',
    createdAt: alert.timestamp,
    scheduledAt: alert.timestamp,
    sentAt: null,
    channels: []
  };

  if (alert.criticalLevel === 'critical') {
    notification.recipients = [contactInfo.manager, contactInfo.backupManager, notificationConfig.emergencyTeam];
    notification.channels = ['wechat', 'sms', 'email'];
  } else {
    notification.recipients = [contactInfo.manager];
    notification.channels = ['wechat'];
  }

  notificationQueue.unshift(notification);
  if (notificationQueue.length > MAX_QUEUE_SIZE) {
    notificationQueue.pop();
  }

  sentNotifications.set(notificationId, notification);
  
  console.log(`[NOTIFICATION] Added to queue: ${notificationId}, level: ${alert.criticalLevel}`);
  
  processNotification(notification);
  
  return notification;
}

function processNotification(notification) {
  setTimeout(() => {
    sendNotificationViaChannels(notification);
  }, 100);
}

function sendNotificationViaChannels(notification) {
  const results = [];
  
  notification.channels.forEach(channel => {
    const channelConfig = notificationConfig.notificationChannels[channel];
    if (!channelConfig || !channelConfig.enabled) {
      results.push({ channel, status: 'disabled' });
      return;
    }

    notification.recipients.forEach(recipient => {
      if (channel === 'sms' && recipient.phone) {
        results.push(sendMockSms(recipient.phone, notification.message));
      } else if (channel === 'email' && recipient.email) {
        results.push(sendMockEmail(recipient.email, notification.message));
      } else if (channel === 'wechat') {
        if (recipient.wechat) {
          results.push(sendMockWechat(recipient.wechat, notification.message));
        } else if (recipient.phone) {
          results.push(sendMockWechat(recipient.phone, notification.message));
        }
      }
    });
  });

  notification.status = 'sent';
  notification.sentAt = Date.now();
  notification.sendResults = results;

  broadcastToFrontend(JSON.stringify({
    type: 'notification',
    data: notification
  }));

  console.log(`[NOTIFICATION] Sent: ${notification.id} via ${notification.channels.join(', ')}`);
  console.log(`           Recipients: ${notification.recipients.map(r => r.name).join(', ')}`);
}

function sendMockSms(phone, message) {
  console.log(`[SMS MOCK] To: ${phone}, Content: ${message.title}`);
  return { channel: 'sms', phone, status: 'success', mock: true };
}

function sendMockEmail(email, message) {
  console.log(`[EMAIL MOCK] To: ${email}, Subject: ${message.title}`);
  return { channel: 'email', email, status: 'success', mock: true };
}

function sendMockWechat(wechatId, message) {
  console.log(`[WECHAT MOCK] To: ${wechatId}, Title: ${message.title}`);
  return { channel: 'wechat', wechatId, status: 'success', mock: true };
}

function sendNotificationQueueState(ws) {
  ws.send(JSON.stringify({
    type: 'notification_queue',
    data: notificationQueue.slice(0, 50)
  }));
}

wss.on('connection', (ws, req) => {
  const headerType = req.headers['x-client-type'] || null;
  if (headerType) {
    registerClient(ws, headerType);
  }

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      if (data.type === 'register') {
        registerClient(ws, data.clientType);
        console.log(`Client registered: ${data.clientType}`);
        return;
      }

      if (data.type === 'alert' || data.type === 'alert_resolved') {
        if (data.type === 'alert' && (data.criticalLevel === 'critical' || data.criticalLevel === 'warning')) {
          const notification = addToNotificationQueue(data);
          if (notification) {
            data.notificationId = notification.id;
            data.notificationStatus = notification.status;
          }
        }
        
        if (data.criticalLevel === 'critical') {
          activeCriticalAlerts.set(data.outletId, data);
        } else if (data.type === 'alert_resolved') {
          activeCriticalAlerts.delete(data.outletId);
        }
        
        broadcastToFrontend(JSON.stringify(data));
      }

      if (data.type === 'pong') {
        ws._lastPong = Date.now();
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    removeClient(ws);
    console.log(`Client disconnected: ${ws._clientType || 'unknown'}`);
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error (${ws._clientType || 'unknown'}):`, error.message);
    removeClient(ws);
  });
});

app.post('/api/sensor', (req, res) => {
  const { outletId, ph, heavyMetal, timestamp } = req.body;

  if (!outletId || ph === undefined || ph === null || heavyMetal === undefined || heavyMetal === null) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const parsedPh = parseFloat(ph);
  const parsedHeavyMetal = parseFloat(heavyMetal);

  if (isNaN(parsedPh) || isNaN(parsedHeavyMetal)) {
    return res.status(400).json({ error: 'Invalid numeric values: ph and heavyMetal must be valid numbers' });
  }

  if (!isFinite(parsedPh) || !isFinite(parsedHeavyMetal)) {
    return res.status(400).json({ error: 'Invalid numeric values: ph and heavyMetal must be finite numbers' });
  }

  const sensorData = {
    outletId,
    ph: parsedPh,
    heavyMetal: parsedHeavyMetal,
    timestamp: timestamp || Date.now()
  };

  if (!SENSOR_DATA_BUFFER.has(outletId)) {
    SENSOR_DATA_BUFFER.set(outletId, []);
  }

  const buffer = SENSOR_DATA_BUFFER.get(outletId);
  buffer.push(sensorData);
  if (buffer.length > MAX_BUFFER_SIZE) {
    buffer.shift();
  }

  broadcastToPython(JSON.stringify(sensorData));
  broadcastToFrontend(JSON.stringify({ type: 'sensor', data: sensorData }));

  res.json({ status: 'success' });
});

app.get('/api/contacts/:outletId', (req, res) => {
  const contactInfo = getContactInfo(req.params.outletId);
  if (!contactInfo) {
    return res.status(404).json({ error: 'Contact not found' });
  }
  res.json(contactInfo);
});

app.get('/api/contacts', (req, res) => {
  res.json(contacts);
});

app.get('/api/notifications', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  res.json({
    queue: notificationQueue.slice(0, limit),
    activeCriticalAlerts: Array.from(activeCriticalAlerts.values()),
    total: notificationQueue.length
  });
});

app.post('/api/notifications/manual', (req, res) => {
  const { outletId, reason } = req.body;
  if (!outletId) {
    return res.status(400).json({ error: 'outletId is required' });
  }
  
  const contactInfo = getContactInfo(outletId);
  if (!contactInfo) {
    return res.status(404).json({ error: 'Contact not found' });
  }

  const alert = {
    outletId,
    alertType: ['manual'],
    ph: 0,
    heavyMetal: 0,
    phSlope: 0,
    heavyMetalSlope: 0,
    criticalLevel: 'warning',
    timestamp: Date.now(),
    continuousRisingMinutes: 0
  };

  const notification = addToNotificationQueue(alert);
  if (notification) {
    notification.manualReason = reason || 'Manual trigger';
    res.json({ status: 'success', notification });
  } else {
    res.status(500).json({ error: 'Failed to create notification' });
  }
});

function broadcastToPython(message) {
  const deadClients = [];
  pythonClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(message);
      } catch (error) {
        console.error('Error sending to Python client:', error.message);
        deadClients.push(client);
      }
    } else {
      deadClients.push(client);
    }
  });
  deadClients.forEach(c => removeClient(c));
}

function broadcastToFrontend(message) {
  const deadClients = [];
  frontendClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(message);
      } catch (error) {
        console.error('Error sending to frontend client:', error.message);
        deadClients.push(client);
      }
    } else {
      deadClients.push(client);
    }
  });
  deadClients.forEach(c => removeClient(c));
}

function sendInitialData(ws) {
  const initialData = {
    type: 'initial',
    outlets: Array.from(SENSOR_DATA_BUFFER.keys()).map(outletId => {
      const buffer = SENSOR_DATA_BUFFER.get(outletId);
      return {
        outletId,
        latestData: buffer.length > 0 ? buffer[buffer.length - 1] : null
      };
    }).filter(o => o.latestData !== null)
  };
  ws.send(JSON.stringify(initialData));
}

setInterval(() => {
  const now = Date.now();
  const allClients = new Set([...pythonClients, ...frontendClients]);
  allClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(JSON.stringify({ type: 'ping', timestamp: now }));
      } catch (error) {
        removeClient(client);
      }
    } else if (client.readyState !== WebSocket.CONNECTING) {
      removeClient(client);
    }
  });
}, 30000);

setInterval(() => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const [id, notification] of sentNotifications.entries()) {
    if (notification.sentAt && notification.sentAt < cutoff) {
      sentNotifications.delete(id);
      removed++;
    }
  }
  if (removed > 0) {
    console.log(`[CLEANUP] Removed ${removed} old notification records`);
  }
}, 60 * 60 * 1000);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Gateway server running on port ${PORT}`);
  console.log(`HTTP endpoint: http://localhost:${PORT}/api/sensor`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}`);
  console.log(`Contacts API: http://localhost:${PORT}/api/contacts`);
  console.log(`Notifications API: http://localhost:${PORT}/api/notifications`);
});
