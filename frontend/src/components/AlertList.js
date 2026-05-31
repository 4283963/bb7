import React from 'react';

const styles = {
  alertList: {
    height: '100%',
    overflowY: 'auto'
  },
  alertItem: {
    background: 'rgba(255, 68, 68, 0.15)',
    border: '1px solid rgba(255, 68, 68, 0.5)',
    borderRadius: '8px',
    padding: '12px',
    marginBottom: '10px',
    position: 'relative',
    overflow: 'hidden'
  },
  alertItemNew: {
    background: 'rgba(255, 68, 68, 0.25)',
    animation: 'pulse 2s infinite'
  },
  alertHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px'
  },
  alertOutlet: {
    color: '#ff4444',
    fontWeight: 'bold',
    fontSize: '14px'
  },
  alertTime: {
    color: '#6b8cae',
    fontSize: '11px'
  },
  alertContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  alertRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px'
  },
  alertLabel: {
    color: '#8ab6d6'
  },
  alertValue: {
    color: '#ff4444',
    fontWeight: 'bold'
  },
  alertType: {
    display: 'inline-block',
    background: '#ff4444',
    color: '#fff',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '10px',
    marginRight: '4px'
  },
  noAlert: {
    color: '#6b8cae',
    textAlign: 'center',
    padding: '40px 20px',
    fontSize: '14px'
  }
};

function AlertList({ alerts }) {
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
  };

  const getAlertTypeName = (type) => {
    if (type === 'ph') return '酸碱度超标';
    if (type === 'heavy_metal') return '重金属超标';
    return type;
  };

  return (
    <div style={styles.alertList}>
      <style>
        {`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
          }
        `}
      </style>
      
      {alerts.length === 0 ? (
        <div style={styles.noAlert}>
          <div style={{ fontSize: '40px', marginBottom: '10px' }}>✓</div>
          <div>暂无警报记录</div>
        </div>
      ) : (
        alerts.map((alert, index) => (
          <div 
            key={alert.id} 
            style={{
              ...styles.alertItem,
              ...(index === 0 ? styles.alertItemNew : {})
            }}
          >
            <div style={styles.alertHeader}>
              <span style={styles.alertOutlet}>
                ⚠ 排污口 {alert.outletId}
              </span>
              <span style={styles.alertTime}>
                {formatTime(alert.timestamp)}
              </span>
            </div>
            
            <div style={styles.alertContent}>
              <div style={{ marginBottom: '8px' }}>
                {alert.alertType?.map(type => (
                  <span key={type} style={styles.alertType}>
                    {getAlertTypeName(type)}
                  </span>
                ))}
              </div>
              
              {alert.ph !== undefined && (
                <div style={styles.alertRow}>
                  <span style={styles.alertLabel}>酸碱度:</span>
                  <span style={styles.alertValue}>{alert.ph?.toFixed(2)}</span>
                </div>
              )}
              
              {alert.heavyMetal !== undefined && (
                <div style={styles.alertRow}>
                  <span style={styles.alertLabel}>重金属:</span>
                  <span style={styles.alertValue}>
                    {alert.heavyMetal?.toFixed(4)} mg/L
                  </span>
                </div>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default AlertList;
