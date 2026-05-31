import React from 'react';

const styles = {
  statusContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '15px',
    height: '100%'
  },
  statusCard: {
    background: 'rgba(0, 50, 100, 0.3)',
    borderRadius: '8px',
    padding: '15px',
    textAlign: 'center'
  },
  statusLabel: {
    color: '#6b8cae',
    fontSize: '12px',
    marginBottom: '8px'
  },
  statusValue: {
    fontSize: '28px',
    fontWeight: 'bold'
  },
  statusGood: {
    color: '#00ff88'
  },
  statusAlert: {
    color: '#ff4444'
  },
  statusNormal: {
    color: '#00d4ff'
  },
  connectionStatus: {
    display: 'inlineBlock',
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    marginRight: '8px'
  },
  connected: {
    background: '#00ff88',
    boxShadow: '0 0 10px #00ff88'
  },
  disconnected: {
    background: '#ff4444',
    boxShadow: '0 0 10px #ff4444'
  },
  connectionText: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#6b8cae',
    fontSize: '12px'
  },
  statusGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  }
};

function StatusPanel({ outlets, connected }) {
  const outletList = Object.entries(outlets);
  const alertingCount = outletList.filter(([_, data]) => data.isAlerting).length;
  const normalCount = outletList.length - alertingCount;

  return (
    <div style={styles.statusContainer}>
      <div style={styles.statusCard}>
        <div style={styles.connectionText}>
          <span style={{
            ...styles.connectionStatus,
            ...(connected ? styles.connected : styles.disconnected)
          }}></span>
          <span>{connected ? '网关连接' : '连接断开'}</span>
        </div>
      </div>

      <div style={styles.statusCard}>
        <div style={styles.statusLabel}>监控排污口</div>
        <div style={{ ...styles.statusValue, ...styles.statusNormal }}>
          {outletList.length}
        </div>
      </div>

      <div style={styles.statusCard}>
        <div style={styles.statusLabel}>正常运行</div>
        <div style={{ ...styles.statusValue, ...styles.statusGood }}>
          {normalCount}
        </div>
      </div>

      <div style={styles.statusCard}>
        <div style={styles.statusLabel}>异常警报</div>
        <div style={{ ...styles.statusValue, ...styles.statusAlert }}>
          {alertingCount}
        </div>
      </div>
    </div>
  );
}

export default StatusPanel;
