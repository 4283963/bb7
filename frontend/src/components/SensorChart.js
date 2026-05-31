import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

const styles = {
  chartContainer: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  chartRow: {
    flex: 1,
    display: 'flex',
    gap: '20px'
  },
  chartWrapper: {
    flex: 1,
    background: 'rgba(10, 30, 60, 0.4)',
    borderRadius: '8px',
    padding: '10px'
  },
  chartTitle: {
    color: '#6b8cae',
    fontSize: '14px',
    marginBottom: '10px',
    textAlign: 'center'
  },
  selectorContainer: {
    display: 'flex',
    gap: '10px',
    marginBottom: '10px',
    flexWrap: 'wrap'
  },
  selectorButton: {
    padding: '6px 16px',
    border: '1px solid #1e5a8a',
    borderRadius: '4px',
    background: 'transparent',
    color: '#6b8cae',
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all 0.2s'
  },
  selectorButtonActive: {
    background: '#00d4ff',
    borderColor: '#00d4ff',
    color: '#0a1628'
  }
};

const outletColors = {
  'A1': '#00d4ff',
  'A2': '#00ff88',
  'A3': '#ffaa00',
  'B1': '#ff66aa',
  'B2': '#aa66ff',
  'C1': '#ff6600'
};

function SensorChart({ outlets }) {
  const [selectedOutlets, setSelectedOutlets] = useState(['A1', 'A2']);

  const toggleOutlet = (outletId) => {
    setSelectedOutlets(prev => 
      prev.includes(outletId)
        ? prev.filter(id => id !== outletId)
        : [...prev, outletId]
    );
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
  };

  const getMergedData = () => {
    const allData = {};
    
    selectedOutlets.forEach(outletId => {
      const outlet = outlets[outletId];
      if (outlet?.history) {
        outlet.history.forEach(point => {
          const key = point.timestamp;
          if (!allData[key]) {
            allData[key] = { timestamp: point.timestamp, time: formatTime(point.timestamp) };
          }
          allData[key][`${outletId}_ph`] = point.ph;
          allData[key][`${outletId}_hm`] = point.heavyMetal;
        });
      }
    });

    return Object.values(allData).sort((a, b) => a.timestamp - b.timestamp);
  };

  const chartData = getMergedData();

  return (
    <div style={styles.chartContainer}>
      <div style={styles.selectorContainer}>
        {Object.keys(outletColors).map(outletId => (
          <button
            key={outletId}
            style={{
              ...styles.selectorButton,
              ...(selectedOutlets.includes(outletId) ? {
                ...styles.selectorButtonActive,
                background: outletColors[outletId],
                borderColor: outletColors[outletId]
              } : {})
            }}
            onClick={() => toggleOutlet(outletId)}
          >
            排污口 {outletId}
          </button>
        ))}
      </div>

      <div style={styles.chartRow}>
        <div style={styles.chartWrapper}>
          <div style={styles.chartTitle}>酸碱度 (pH) 趋势</div>
          <ResponsiveContainer width="100%" height="85%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis 
                dataKey="time" 
                stroke="#4a6f8f" 
                tick={{ fill: '#6b8cae', fontSize: 10 }}
              />
              <YAxis 
                stroke="#4a6f8f" 
                tick={{ fill: '#6b8cae', fontSize: 10 }}
                domain={[5, 12]}
              />
              <Tooltip 
                contentStyle={{ 
                  background: 'rgba(10, 30, 60, 0.95)', 
                  border: '1px solid #00d4ff',
                  color: '#fff'
                }}
              />
              <Legend wrapperStyle={{ color: '#6b8cae', fontSize: 11 }} />
              <ReferenceLine y={9} stroke="#ff4444" strokeDasharray="5 5" label={{ value: '阈值', fill: '#ff4444', fontSize: 10 }} />
              {selectedOutlets.map(outletId => (
                <Line
                  key={`${outletId}_ph`}
                  type="monotone"
                  dataKey={`${outletId}_ph`}
                  name={`${outletId} pH`}
                  stroke={outletColors[outletId]}
                  dot={false}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div style={styles.chartWrapper}>
          <div style={styles.chartTitle}>重金属浓度 (mg/L) 趋势</div>
          <ResponsiveContainer width="100%" height="85%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis 
                dataKey="time" 
                stroke="#4a6f8f" 
                tick={{ fill: '#6b8cae', fontSize: 10 }}
              />
              <YAxis 
                stroke="#4a6f8f" 
                tick={{ fill: '#6b8cae', fontSize: 10 }}
                domain={[0, 1]}
              />
              <Tooltip 
                contentStyle={{ 
                  background: 'rgba(10, 30, 60, 0.95)', 
                  border: '1px solid #00d4ff',
                  color: '#fff'
                }}
              />
              <Legend wrapperStyle={{ color: '#6b8cae', fontSize: 11 }} />
              <ReferenceLine y={0.5} stroke="#ff4444" strokeDasharray="5 5" label={{ value: '阈值', fill: '#ff4444', fontSize: 10 }} />
              {selectedOutlets.map(outletId => (
                <Line
                  key={`${outletId}_hm`}
                  type="monotone"
                  dataKey={`${outletId}_hm`}
                  name={`${outletId} 重金属`}
                  stroke={outletColors[outletId]}
                  dot={false}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default SensorChart;
