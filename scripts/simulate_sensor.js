const http = require('http');

const GATEWAY_URL = 'http://localhost:3001/api/sensor';

const outlets = [
  { id: 'A1', basePh: 7.2, baseHeavyMetal: 0.15 },
  { id: 'A2', basePh: 7.0, baseHeavyMetal: 0.10 },
  { id: 'A3', basePh: 7.5, baseHeavyMetal: 0.20 },
  { id: 'B1', basePh: 6.8, baseHeavyMetal: 0.08 },
  { id: 'B2', basePh: 7.3, baseHeavyMetal: 0.12 },
  { id: 'C1', basePh: 7.1, baseHeavyMetal: 0.18 }
];

let step = 0;
const warningSteps = [30, 120];
const criticalSteps = [60];
let anomalyOutlet = null;
let anomalyPhase = 0;
let anomalyType = 'warning';

function generateSensorData(outlet) {
  let ph = outlet.basePh + (Math.random() - 0.5) * 0.3;
  let heavyMetal = outlet.baseHeavyMetal + (Math.random() - 0.5) * 0.02;

  if (anomalyOutlet === outlet.id && anomalyPhase > 0) {
    const rateMultiplier = anomalyType === 'critical' ? 2.5 : 1;
    if (anomalyPhase <= 100) {
      ph += anomalyPhase * 0.06 * rateMultiplier;
      heavyMetal += anomalyPhase * 0.012 * rateMultiplier;
    }
  }

  return {
    outletId: outlet.id,
    ph: Math.max(6, Math.min(14, ph)),
    heavyMetal: Math.max(0, Math.min(5, heavyMetal)),
    timestamp: Date.now()
  };
}

function sendData(data) {
  const postData = JSON.stringify(data);
  
  const options = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  const url = new URL(GATEWAY_URL);
  options.hostname = url.hostname;
  options.port = url.port;
  options.path = url.pathname;

  const req = http.request(options, (res) => {
    if (res.statusCode !== 200) {
      console.log(`Request failed: ${res.statusCode}`);
    }
  });

  req.on('error', (e) => {
    console.error(`Problem with request: ${e.message}`);
  });

  req.write(postData);
  req.end();
}

function simulate() {
  step++;
  
  if (warningSteps.includes(step)) {
    const randomIndex = Math.floor(Math.random() * outlets.length);
    anomalyOutlet = outlets[randomIndex].id;
    anomalyPhase = 0;
    anomalyType = 'warning';
    console.log(`\n=== 开始模拟 ${anomalyOutlet} 排污口【警告级别】异常 ===`);
  }
  
  if (criticalSteps.includes(step)) {
    const randomIndex = Math.floor(Math.random() * outlets.length);
    anomalyOutlet = outlets[randomIndex].id;
    anomalyPhase = 0;
    anomalyType = 'critical';
    console.log(`\n=== 开始模拟 ${anomalyOutlet} 排污口【极度危险级别】异常 ===`);
    console.log(`=== 将快速触发紧急通知 ===`);
  }
  
  if (anomalyOutlet && anomalyPhase <= 120) {
    anomalyPhase++;
    if (anomalyPhase > 120) {
      console.log(`=== ${anomalyOutlet} 排污口异常模拟结束 ===\n`);
      anomalyOutlet = null;
    }
  }

  outlets.forEach(outlet => {
    const data = generateSensorData(outlet);
    sendData(data);
  });

  if (step % 30 === 0) {
    console.log(`已发送 ${step} 秒数据`);
  }
}

console.log('传感器模拟开始...');
console.log(`每秒发送 ${outlets.length} 个排污口数据`);
console.log(`警告级异常: 第 ${warningSteps.join(', ')} 秒触发`);
console.log(`极度危险级异常: 第 ${criticalSteps.join(', ')} 秒触发（将触发通知）`);
console.log(`提示: 极度危险异常将快速触发紧急通知发送给负责人\n`);

setInterval(simulate, 1000);
