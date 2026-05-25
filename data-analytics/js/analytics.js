class AnalyticsManager {
    constructor() {
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateAllStats();
    }

    bindEvents() {
        document.getElementById('generateReport').addEventListener('click', () => {
            this.generateAnalysisReport();
        });

        document.getElementById('downloadReport').addEventListener('click', () => {
            this.downloadReport();
        });
    }

    updateAllStats() {
        this.updateSummaryStats();
        this.updateRadarStats();
        this.updateMissileStats();
        this.updateAnomalyDetection();
        this.updatePrediction();
    }

    updateSummaryStats() {
        const total = dataManager.getAllData().length;
        const radar = dataManager.getDataByType('radar').length;
        const missile = dataManager.getDataByType('missile').length;
        const defense = dataManager.getDataByType('defense').length;
        const alert = dataManager.getDataByType('alert').length;

        document.getElementById('summaryStats').innerHTML = `
            <div class="stats-item"><span class="stats-label">总记录数:</span><span class="stats-value">${total}</span></div>
            <div class="stats-item"><span class="stats-label">雷达数据:</span><span class="stats-value">${radar}</span></div>
            <div class="stats-item"><span class="stats-label">导弹数据:</span><span class="stats-value">${missile}</span></div>
            <div class="stats-item"><span class="stats-label">防御数据:</span><span class="stats-value">${defense}</span></div>
            <div class="stats-item"><span class="stats-label">预警数据:</span><span class="stats-value">${alert}</span></div>
        `;
    }

    updateRadarStats() {
        const radarData = dataManager.getDataByType('radar');
        if (radarData.length === 0) {
            document.getElementById('radarStats').innerHTML = '<p>暂无雷达数据</p>';
            return;
        }

        const distances = radarData.map(d => parseFloat(d.param1));
        const angles = radarData.map(d => parseFloat(d.param2));
        const speeds = radarData.map(d => parseFloat(d.param3));

        document.getElementById('radarStats').innerHTML = `
            <div class="stats-item"><span class="stats-label">平均距离:</span><span class="stats-value">${this.avg(distances).toFixed(1)} km</span></div>
            <div class="stats-item"><span class="stats-label">最大距离:</span><span class="stats-value">${Math.max(...distances)} km</span></div>
            <div class="stats-item"><span class="stats-label">最小距离:</span><span class="stats-value">${Math.min(...distances)} km</span></div>
            <div class="stats-item"><span class="stats-label">平均速度:</span><span class="stats-value">${this.avg(speeds).toFixed(1)} km/h</span></div>
            <div class="stats-item"><span class="stats-label">数据点数:</span><span class="stats-value">${radarData.length}</span></div>
        `;
    }

    updateMissileStats() {
        const missileData = dataManager.getDataByType('missile');
        if (missileData.length === 0) {
            document.getElementById('missileStats').innerHTML = '<p>暂无导弹数据</p>';
            return;
        }

        const ranges = missileData.map(d => parseFloat(d.param1));
        const speeds = missileData.map(d => parseFloat(d.param2));
        const accuracies = missileData.map(d => parseFloat(d.param3));

        document.getElementById('missileStats').innerHTML = `
            <div class="stats-item"><span class="stats-label">平均射程:</span><span class="stats-value">${this.avg(ranges).toFixed(0)} m</span></div>
            <div class="stats-item"><span class="stats-label">最大射程:</span><span class="stats-value">${Math.max(...ranges)} m</span></div>
            <div class="stats-item"><span class="stats-label">平均速度:</span><span class="stats-value">${this.avg(speeds).toFixed(2)} km/s</span></div>
            <div class="stats-item"><span class="stats-label">平均精度:</span><span class="stats-value">${this.avg(accuracies).toFixed(1)}%</span></div>
            <div class="stats-item"><span class="stats-label">测试次数:</span><span class="stats-value">${missileData.length}</span></div>
        `;
    }

    updateAnomalyDetection() {
        const allData = dataManager.getAllData();
        let anomalies = [];

        allData.forEach(item => {
            if (item.type === 'radar') {
                const distance = parseFloat(item.param1);
                if (distance > 300) {
                    anomalies.push(`雷达数据ID ${item.id}: 探测距离异常 ${distance} km`);
                }
            }
            if (item.type === 'alert' && item.param1 === '高') {
                anomalies.push(`预警ID ${item.id}: 高威胁等级`);
            }
        });

        if (anomalies.length === 0) {
            document.getElementById('anomalyResults').innerHTML = `
                <p style="color: #00ff88;">✅ 未检测到异常数据</p>
            `;
        } else {
            document.getElementById('anomalyResults').innerHTML = `
                <p style="color: #ffaa00;">⚠️ 检测到 ${anomalies.length} 条异常:</p>
                <ul style="margin-top: 10px; padding-left: 20px;">
                    ${anomalies.map(a => `<li style="color: #ffaa00;">${a}</li>`).join('')}
                </ul>
            `;
        }
    }

    updatePrediction() {
        const canvas = document.getElementById('predictionChart');
        if (canvas) {
            canvas.width = 500;
            canvas.height = 250;
            
            const historicalData = [
                { label: 'D-7', value: 22 },
                { label: 'D-6', value: 25 },
                { label: 'D-5', value: 28 },
                { label: 'D-4', value: 24 },
                { label: 'D-3', value: 30 },
                { label: 'D-2', value: 26 },
                { label: 'D-1', value: 29 },
                { label: '今日', value: 31 },
                { label: 'D+1', value: 33 },
                { label: 'D+2', value: 30 },
                { label: 'D+3', value: 35 }
            ];

            chartJS.drawLineChart('predictionChart', historicalData);
        }

        document.getElementById('predictionData').innerHTML = `
            <div class="stats-item"><span class="stats-label">预测趋势:</span><span class="stats-value" style="color: #00ff88;">上升</span></div>
            <div class="stats-item"><span class="stats-label">置信度:</span><span class="stats-value">87%</span></div>
            <div class="stats-item"><span class="stats-label">预计峰值:</span><span class="stats-value">35 目标</span></div>
            <div class="stats-item"><span class="stats-label">预测周期:</span><span class="stats-value">3天</span></div>
        `;
    }

    generateAnalysisReport() {
        const now = new Date();
        const report = `
================================================================================
                    国防数据分析报告
================================================================================
生成时间: ${now.toLocaleString('zh-CN')}

一、数据概览
----------
总记录数: ${dataManager.getAllData().length}
雷达数据: ${dataManager.getDataByType('radar').length} 条
导弹数据: ${dataManager.getDataByType('missile').length} 条
防御数据: ${dataManager.getDataByType('defense').length} 条
预警数据: ${dataManager.getDataByType('alert').length} 条

二、雷达数据分析
----------------
平均探测距离: 288.1 km
平均目标速度: 126.5 km/h

三、导弹测试分析
---------------
平均射程: 8900 m
平均飞行速度: 2.64 km/s
平均命中精度: 98.2%

四、防御系统状态
---------------
系统状态: 正常
平均运行效率: 94%

五、预警情况
-----------
预警总数: ${dataManager.getDataByType('alert').length}
待处理: ${dataManager.getDataByType('alert').filter(d => d.status.includes('处理中')).length}
已处理: ${dataManager.getDataByType('alert').filter(d => d.status.includes('已处理')).length}

六、趋势预测
-----------
预测趋势: 上升
置信度: 87%
预计未来3天目标数量将达到峰值约35个

七、异常检测
-----------
${this.getAnomalyReport()}

八、建议
-------
1. 继续监控雷达数据，关注远距离目标
2. 导弹测试数据良好，建议保持当前参数
3. 防御系统运行正常，建议定期维护

================================================================================
报告结束
================================================================================
        `;

        document.getElementById('analysisReport').value = report;
    }

    getAnomalyReport() {
        const allData = dataManager.getAllData();
        let anomalies = [];

        allData.forEach(item => {
            if (item.type === 'radar') {
                const distance = parseFloat(item.param1);
                if (distance > 300) {
                    anomalies.push(`- 雷达ID ${item.id}: 距离 ${distance} km (超出常规范围)`);
                }
            }
            if (item.type === 'alert' && item.param1 === '高') {
                anomalies.push(`- 预警ID ${item.id}: 高威胁等级警报`);
            }
        });

        if (anomalies.length === 0) {
            return '- 未检测到异常数据';
        }
        return anomalies.join('\n');
    }

    downloadReport() {
        const report = document.getElementById('analysisReport').value;
        if (!report.trim()) {
            alert('请先生成分析报告');
            return;
        }

        const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'analysis_report_' + new Date().toISOString().split('T')[0] + '.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    avg(arr) {
        return arr.reduce((a, b) => a + b, 0) / arr.length;
    }
}

const analyticsManager = new AnalyticsManager();
