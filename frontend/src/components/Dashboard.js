import React from 'react';
import OutletMap from './OutletMap';
import SensorChart from './SensorChart';
import AlertList from './AlertList';
import StatusPanel from './StatusPanel';
import NotificationList from './NotificationList';

const styles = {
  container: {
    width: '100%',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    padding: '20px',
    background: 'linear-gradient(135deg, #0a1628 0%, #1a2d4a 100%)'
  },
  header: {
    textAlign: 'center',
    padding: '15px 0',
    borderBottom: '2px solid #00d4ff',
    marginBottom: '20px'
  },
  title: {
    color: '#00d4ff',
    fontSize: '32px',
    fontWeight: 'bold',
    textShadow: '0 0 20px rgba(0, 212, 255, 0.5)'
  },
  subtitle: {
    color: '#6b8cae',
    fontSize: '14px',
    marginTop: '5px'
  },
  mainContent: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '1fr 400px',
    gap: '20px'
  },
  leftPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  rightPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  panel: {
    background: 'rgba(10, 30, 60, 0.6)',
    border: '1px solid #1e5a8a',
    borderRadius: '8px',
    padding: '20px',
    boxShadow: '0 4px 20px rgba(0, 100, 200, 0.1)'
  },
  criticalPanel: {
    background: 'rgba(60, 10, 10, 0.6)',
    border: '1px solid #ff4444',
    borderRadius: '8px',
    padding: '20px',
    boxShadow: '0 4px 20px rgba(255, 68, 68, 0.1)',
    animation: 'criticalPulse 2s ease-in-out infinite alternate'
  },
  panelTitle: {
    color: '#00d4ff',
    fontSize: '18px',
    fontWeight: 'bold',
    marginBottom: '15px',
    paddingBottom: '10px',
    borderBottom: '1px solid #1e5a8a'
  },
  criticalTitle: {
    color: '#ff4444',
    fontSize: '18px',
    fontWeight: 'bold',
    marginBottom: '15px',
    paddingBottom: '10px',
    borderBottom: '1px solid #ff4444'
  }
};

function Dashboard({ outlets, alerts, notifications, connected }) {
  const hasCriticalAlert = Object.values(outlets).some(o => o.isCritical);

  return (
    <div style={styles.container}>
      <style>
        {`
          @keyframes criticalPulse {
            0% { box-shadow: 0 4px 20px rgba(255, 68, 68, 0.2); }
            100% { box-shadow: 0 4px 30px rgba(255, 68, 68, 0.5); }
          }
        `}
      </style>
      
      <div style={styles.header}>
        <h1 style={styles.title}>化工园区排污口水质指标异常动态监控分析大屏</h1>
        <p style={styles.subtitle}>实时监控 · 趋势分析 · 智能预警</p>
      </div>

      <div style={styles.mainContent}>
        <div style={styles.leftPanel}>
          <div style={{ ...(hasCriticalAlert ? styles.criticalPanel : styles.panel, flex: 2 }}>
            <h2 style={hasCriticalAlert ? styles.criticalTitle : styles.panelTitle}>
              {hasCriticalAlert ? '⚠ 极度危险警报生效中' : '园区排污口分布'}
            </h2>
            <OutletMap outlets={outlets} />
          </div>
          
          <div style={{ ...styles.panel, flex: 3 }}>
            <h2 style={styles.panelTitle}>水质指标趋势图</h2>
            <SensorChart outlets={outlets} />
          </div>
        </div>

        <div style={styles.rightPanel}>
          <div style={{ ...styles.panel, flex: 1 }}>
            <h2 style={styles.panelTitle}>系统状态</h2>
            <StatusPanel outlets={outlets} connected={connected} />
          </div>
          
          <div style={{ ...styles.panel, flex: 2 }}>
            <h2 style={styles.panelTitle}>通知队列</h2>
            <NotificationList notifications={notifications} />
          </div>

          <div style={{ ...styles.panel, flex: 2 }}>
            <h2 style={styles.panelTitle}>警报记录</h2>
            <AlertList alerts={alerts} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
