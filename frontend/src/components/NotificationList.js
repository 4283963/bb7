import React from 'react';

const styles = {
  notificationList: {
    height: '100%',
    overflowY: 'auto'
  },
  notificationItem: {
    background: 'rgba(0, 100, 200, 0.15)',
    border: '1px solid rgba(0, 212, 255, 0.5)',
    borderRadius: '8px',
    padding: '12px',
    marginBottom: '10px'
  },
  criticalNotification: {
    background: 'rgba(255, 0, 0, 0.2)',
    border: '2px solid #ff0000',
    boxShadow: '0 0 15px rgba(255, 0, 0, 0.3)'
  },
  warningNotification: {
    background: 'rgba(255, 170, 0, 0.15)',
    border: '1px solid #ffaa00'
  },
  notificationHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px'
  },
  notificationOutlet: {
    color: '#00d4ff',
    fontWeight: 'bold',
    fontSize: '13px'
  },
  criticalOutlet: {
    color: '#ff0000',
    fontWeight: 'bold',
    fontSize: '13px'
  },
  notificationTime: {
    color: '#6b8cae',
    fontSize: '10px'
  },
  notificationContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  notificationTitle: {
    color: '#fff',
    fontSize: '12px',
    fontWeight: 'bold',
    marginBottom: '4px'
  },
  notificationRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '11px'
  },
  notificationLabel: {
    color: '#8ab6d6'
  },
  notificationValue: {
    color: '#00d4ff',
    fontWeight: 'bold'
  },
  criticalValue: {
    color: '#ff0000',
    fontWeight: 'bold'
  },
  notificationType: {
    display: 'inline-block',
    color: '#fff',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '10px',
    marginRight: '4px',
    marginBottom: '4px'
  },
  typeSMS: {
    background: '#25d366'
  },
  typeEmail: {
    background: '#ea4335'
  },
  typeWechat: {
    background: '#07c160'
  },
  recipients: {
    marginTop: '6px',
    paddingTop: '6px',
    borderTop: '1px solid rgba(0, 212, 255, 0.2)',
    fontSize: '10px',
    color: '#8ab6d6'
  },
  recipientBadge: {
    display: 'inline-block',
    background: 'rgba(0, 212, 255, 0.2)',
    color: '#00d4ff',
    padding: '2px 6px',
    borderRadius: '4px',
    marginRight: '4px',
    marginTop: '2px'
  },
  statusSent: {
    color: '#00ff88',
    fontSize: '10px',
    fontWeight: 'bold'
  },
  noNotification: {
    color: '#6b8cae',
    textAlign: 'center',
    padding: '30px 20px',
    fontSize: '13px'
  },
  levelBadge: {
    display: 'inline-block',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: 'bold',
    marginLeft: '6px'
  },
  levelCritical: {
    background: '#ff0000',
    color: '#fff'
  },
  levelWarning: {
    background: '#ffaa00',
    color: '#000'
  }
};

function NotificationList({ notifications }) {
  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
  };

  const getLevelBadge = (level) => {
    if (level === 'critical') {
      return <span style={{ ...styles.levelBadge, ...styles.levelCritical }}>极度危险</span>;
    } else if (level === 'warning') {
      return <span style={{ ...styles.levelBadge, ...styles.levelWarning }}>警告</span>;
    }
    return null;
  };

  const getChannelStyle = (channel) => {
    switch (channel) {
      case 'sms': return styles.typeSMS;
      case 'email': return styles.typeEmail;
      case 'wechat': return styles.typeWechat;
      default: return {};
    }
  };

  const getChannelName = (channel) => {
    switch (channel) {
      case 'sms': return '短信';
      case 'email': return '邮件';
      case 'wechat': return '微信';
      default: return channel;
    }
  };

  if (!notifications || notifications.length === 0) {
    return (
      <div style={styles.notificationList}>
        <div style={styles.noNotification}>
          <div style={{ fontSize: '36px', marginBottom: '10px' }}>📬</div>
          <div>暂无通知记录</div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.notificationList}>
      {notifications.map((notification, index) => {
        const isCritical = notification.criticalLevel === 'critical';
        const isWarning = notification.criticalLevel === 'warning';
        
        return (
          <div 
            key={notification.id || index}
            style={{
              ...styles.notificationItem,
              ...(isCritical ? styles.criticalNotification : 
                 isWarning ? styles.warningNotification : {})
            }}
          >
            <div style={styles.notificationHeader}>
              <span style={isCritical ? styles.criticalOutlet : styles.notificationOutlet}>
                📢 {notification.outletName || notification.outletId}
                {getLevelBadge(notification.criticalLevel)}
              </span>
              <span style={styles.notificationTime}>
                {formatTime(notification.createdAt)}
              </span>
            </div>
            
            <div style={styles.notificationContent}>
              <div style={styles.notificationTitle}>
                {notification.message?.title || '水质异常警报通知'}
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                {notification.channels?.map((channel, i) => (
                  <span key={i} style={{ ...styles.notificationType, ...getChannelStyle(channel) }}>
                    {getChannelName(channel)}
                  </span>
                ))}
                <span style={styles.statusSent}>
                  {' '}✓ 已发送
                </span>
              </div>
              
              {notification.recipients && notification.recipients.length > 0 && (
                <div style={styles.recipients}>
                  <div>接收人:</div>
                  {notification.recipients.map((r, i) => (
                    <span key={i} style={styles.recipientBadge}>
                      {r.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default NotificationList;
