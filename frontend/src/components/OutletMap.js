import React, { useState, useEffect } from 'react';

const styles = {
  mapContainer: {
    position: 'relative',
    width: '100%',
    height: '100%',
    background: 'linear-gradient(180deg, #0d2847 0%, #1a3a5c 100%)',
    borderRadius: '8px',
    overflow: 'hidden'
  },
  parkArea: {
    position: 'absolute',
    top: '20%',
    left: '10%',
    width: '80%',
    height: '60%',
    background: 'rgba(30, 80, 120, 0.3)',
    border: '2px dashed #00d4ff',
    borderRadius: '4px'
  },
  parkLabel: {
    position: 'absolute',
    top: '5px',
    left: '50%',
    transform: 'translateX(-50%)',
    color: '#00d4ff',
    fontSize: '14px',
    fontWeight: 'bold'
  },
  river: {
    position: 'absolute',
    bottom: '10%',
    left: 0,
    width: '100%',
    height: '30px',
    background: 'linear-gradient(90deg, #1e5a8a, #2a7ab8, #1e5a8a)',
    borderRadius: '15px',
    opacity: 0.7
  },
  outletMarker: {
    position: 'absolute',
    width: '50px',
    height: '50px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    border: '3px solid',
    zIndex: 10
  },
  outletNormal: {
    background: 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
    borderColor: '#00ff88',
    boxShadow: '0 0 20px rgba(0, 255, 136, 0.5)'
  },
  outletAlert: {
    background: 'linear-gradient(135deg, #ff4444 0%, #cc0000 100%)',
    borderColor: '#ff4444',
    boxShadow: '0 0 30px rgba(255, 68, 68, 0.8)',
    animation: 'blink 0.5s ease-in-out infinite alternate'
  },
  outletCritical: {
    background: 'linear-gradient(135deg, #ff0000 0%, #8b0000 100%)',
    borderColor: '#ff0000',
    boxShadow: '0 0 40px rgba(255, 0, 0, 1)',
    animation: 'criticalBlink 0.25s ease-in-out infinite alternate',
    width: '60px',
    height: '60px',
    zIndex: 20
  },
  outletLabel: {
    color: '#fff',
    fontSize: '11px',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  criticalLabel: {
    color: '#fff',
    fontSize: '13px',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  tooltip: {
    position: 'absolute',
    background: 'rgba(0, 20, 40, 0.95)',
    border: '1px solid #00d4ff',
    borderRadius: '6px',
    padding: '12px',
    color: '#fff',
    fontSize: '12px',
    zIndex: 100,
    minWidth: '200px',
    pointerEvents: 'none'
  },
  criticalTooltip: {
    border: '2px solid #ff0000',
    boxShadow: '0 0 20px rgba(255, 0, 0, 0.5)'
  },
  tooltipTitle: {
    color: '#00d4ff',
    fontWeight: 'bold',
    marginBottom: '8px',
    fontSize: '14px'
  },
  criticalTitle: {
    color: '#ff0000',
    fontWeight: 'bold',
    marginBottom: '8px',
    fontSize: '14px'
  },
  tooltipRow: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '5px'
  },
  tooltipValue: {
    fontWeight: 'bold'
  },
  normalValue: {
    color: '#00ff88'
  },
  alertValue: {
    color: '#ff4444'
  },
  criticalValue: {
    color: '#ff0000',
    fontSize: '13px'
  },
  risingInfo: {
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid #1e5a8a',
    fontSize: '11px',
    color: '#ffaa00'
  },
  legend: {
    position: 'absolute',
    bottom: '50px',
    right: '15px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#8ab6d6',
    fontSize: '12px'
  },
  legendDot: {
    width: '12px',
    height: '12px',
    borderRadius: '50%'
  }
};

const outletPositions = {
  'A1': { top: '30%', left: '20%' },
  'A2': { top: '30%', left: '50%' },
  'A3': { top: '30%', left: '75%' },
  'B1': { top: '55%', left: '25%' },
  'B2': { top: '55%', left: '60%' },
  'C1': { top: '70%', left: '35%' }
};

function OutletMap({ outlets }) {
  const [hoveredOutlet, setHoveredOutlet] = useState(null);
  const [fastBlinkState, setFastBlinkState] = useState(true);
  const [slowBlinkState, setSlowBlinkState] = useState(true);

  useEffect(() => {
    const fastInterval = setInterval(() => {
      setFastBlinkState(prev => !prev);
    }, 250);
    
    const slowInterval = setInterval(() => {
      setSlowBlinkState(prev => !prev);
    }, 500);
    
    return () => {
      clearInterval(fastInterval);
      clearInterval(slowInterval);
    };
  }, []);

  const getOutletStyle = (outlet) => {
    const isAlerting = outlet?.isAlerting || false;
    const isCritical = outlet?.isCritical || false;
    
    if (isCritical) {
      return {
        ...styles.outletMarker,
        ...styles.outletCritical,
        opacity: fastBlinkState ? 1 : 0.3,
        transform: fastBlinkState ? 'scale(1.2)' : 'scale(0.9)'
      };
    } else if (isAlerting) {
      return {
        ...styles.outletMarker,
        ...styles.outletAlert,
        opacity: slowBlinkState ? 1 : 0.4,
        transform: slowBlinkState ? 'scale(1.1)' : 'scale(0.9)'
      };
    }
    return { ...styles.outletMarker, ...styles.outletNormal };
  };

  const formatRisingMinutes = (minutes) => {
    if (!minutes || minutes < 1) return '刚刚开始上升';
    const mins = Math.floor(minutes);
    const secs = Math.floor((minutes - mins) * 60);
    return `已连续上升 ${mins}分${secs}秒`;
  };

  return (
    <div style={styles.mapContainer}>
      <style>
        {`
          @keyframes blink {
            0% { opacity: 1; transform: scale(1); }
            100% { opacity: 0.4; transform: scale(1.2); }
          }
          @keyframes criticalBlink {
            0% { opacity: 1; transform: scale(1); box-shadow: 0 0 40px rgba(255, 0, 0, 1); }
            100% { opacity: 0.3; transform: scale(1.3); box-shadow: 0 0 60px rgba(255, 0, 0, 1); }
          }
        `}
      </style>
      
      <div style={styles.parkArea}>
        <span style={styles.parkLabel}>化工园区</span>
      </div>
      
      <div style={styles.river}></div>
      
      {Object.entries(outletPositions).map(([outletId, position]) => {
        const outlet = outlets[outletId];
        const isAlerting = outlet?.isAlerting || false;
        const isCritical = outlet?.isCritical || false;
        
        return (
          <div
            key={outletId}
            style={{ ...getOutletStyle(outlet), ...position }}
            onMouseEnter={() => setHoveredOutlet(outletId)}
            onMouseLeave={() => setHoveredOutlet(null)}
          >
            <span style={isCritical ? styles.criticalLabel : styles.outletLabel}>
              {isCritical ? '⚠' : outletId}
            </span>
            
            {hoveredOutlet === outletId && outlet?.latestData && (
              <div style={{
                ...styles.tooltip,
                ...(isCritical ? styles.criticalTooltip : {}),
                top: isCritical ? '70px' : '60px',
                left: '50%',
                transform: 'translateX(-50%)'
              }}>
                <div style={isCritical ? styles.criticalTitle : styles.tooltipTitle}>
                  {isCritical ? '🚨 极度危险 - ' : ''}排污口 {outletId}
                </div>
                <div style={styles.tooltipRow}>
                  <span>酸碱度 (pH):</span>
                  <span style={{
                    ...styles.tooltipValue,
                    ...(isCritical ? styles.criticalValue : 
                       outlet.latestData.ph > 9 ? styles.alertValue : styles.normalValue)
                  }}>
                    {outlet.latestData.ph.toFixed(2)}
                  </span>
                </div>
                <div style={styles.tooltipRow}>
                  <span>重金属:</span>
                  <span style={{
                    ...styles.tooltipValue,
                    ...(isCritical ? styles.criticalValue :
                       outlet.latestData.heavyMetal > 0.5 ? styles.alertValue : styles.normalValue)
                  }}>
                    {outlet.latestData.heavyMetal.toFixed(3)} mg/L
                  </span>
                </div>
                <div style={styles.tooltipRow}>
                  <span>状态:</span>
                  <span style={{
                    ...styles.tooltipValue,
                    ...(isCritical ? styles.criticalValue :
                       isAlerting ? styles.alertValue : styles.normalValue)
                  }}>
                    {isCritical ? '🚨 极度危险' : isAlerting ? '⚠ 警报中' : '✓ 正常'}
                  </span>
                </div>
                
                {(isAlerting || isCritical) && outlet.continuousRisingMinutes && (
                  <div style={styles.risingInfo}>
                    ⚡ {formatRisingMinutes(outlet.continuousRisingMinutes)}
                  </div>
                )}
                
                {isCritical && (
                  <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #ff0000', color: '#ff4444', fontSize: '11px' }}>
                    📢 紧急通知已发送至负责人
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      
      <div style={styles.legend}>
        <div style={styles.legendItem}>
          <div style={{ ...styles.legendDot, background: '#00ff88' }}></div>
          <span>正常</span>
        </div>
        <div style={styles.legendItem}>
          <div style={{ ...styles.legendDot, background: '#ff4444', animation: 'blink 0.5s infinite alternate' }}></div>
          <span>异常警报</span>
        </div>
        <div style={styles.legendItem}>
          <div style={{ ...styles.legendDot, background: '#ff0000', animation: 'criticalBlink 0.25s infinite alternate' }}></div>
          <span>极度危险</span>
        </div>
      </div>
    </div>
  );
}

export default OutletMap;
