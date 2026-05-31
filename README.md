# 化工园区排污口水质指标异常动态监控分析大屏

## 项目架构

```
├── gateway.js              # Node.js 网关服务
├── package.json            # Node.js 依赖
├── python-service/
│   ├── trend_analyzer.py   # Python 趋势分析服务
│   └── requirements.txt    # Python 依赖
├── frontend/
│   ├── src/
│   │   ├── App.js
│   │   ├── index.js
│   │   └── components/
│   │       ├── Dashboard.js
│   │       ├── OutletMap.js      # 排污口地图（带闪烁警报）
│   │       ├── SensorChart.js    # 动态趋势图表
│   │       ├── AlertList.js      # 警报记录列表
│   │       └── StatusPanel.js    # 系统状态面板
│   └── package.json
└── scripts/
    └── simulate_sensor.js  # 模拟传感器数据脚本
```

## 功能说明

### 1. Node.js 网关服务
- 接收传感器数据的 HTTP API (`POST /api/sensor`)
- WebSocket 实时转发数据到 Python 服务和 React 前端
- 数据缓冲区存储最近 10 分钟数据

### 2. Python 趋势分析服务
- 实时接收传感器数据
- 使用最小二乘法计算过去 10 分钟数据的上升斜率
- 异常检测逻辑：
  - 酸碱度 (pH) > 9.0 **且** 上升斜率 > 0.001/秒
  - 重金属浓度 > 0.5 mg/L **且** 上升斜率 > 0.0001/秒
- 检测到异常时发送警报给前端

### 3. React 大屏前端
- **排污口分布图**：显示 6 个排污口位置，异常时变红闪烁
- **水质趋势图**：实时显示 pH 值和重金属浓度的变化曲线
- **系统状态面板**：显示连接状态、监控数量、正常/异常统计
- **警报记录**：记录所有异常警报事件

## 快速开始

### 1. 安装依赖

```bash
# 安装 Node.js 网关依赖
npm install

# 安装 Python 依赖
cd python-service
pip install -r requirements.txt
cd ..

# 安装前端依赖
cd frontend
npm install
cd ..
```

### 2. 启动服务

**终端 1 - 启动 Node.js 网关：**
```bash
npm start
```

**终端 2 - 启动 Python 趋势分析服务：**
```bash
cd python-service
python trend_analyzer.py
```

**终端 3 - 启动 React 前端：**
```bash
cd frontend
npm start
```

**终端 4 - 启动模拟传感器（可选）：**
```bash
node scripts/simulate_sensor.js
```

### 3. 访问大屏

打开浏览器访问：`http://localhost:3000`

## 数据格式

### 传感器数据发送格式
```json
{
  "outletId": "A1",
  "ph": 7.5,
  "heavyMetal": 0.15,
  "timestamp": 1234567890
}
```

### 警报数据格式
```json
{
  "type": "alert",
  "outletId": "A1",
  "alertType": ["ph", "heavy_metal"],
  "ph": 9.5,
  "phSlope": 0.005,
  "heavyMetal": 0.6,
  "heavyMetalSlope": 0.0002,
  "timestamp": 1234567890
}
```
