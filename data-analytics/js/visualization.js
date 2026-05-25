class VisualizationManager {
    constructor() {
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateDashboardCharts();
    }

    bindEvents() {
        document.getElementById('refreshChart').addEventListener('click', () => {
            this.refreshMainChart();
        });

        document.getElementById('chartType').addEventListener('change', () => {
            this.refreshMainChart();
        });

        document.getElementById('dataSource').addEventListener('change', () => {
            this.refreshMainChart();
        });
    }

    updateDashboardCharts() {
        this.updateTrendChart();
        this.updatePieChart();
        this.updateAlertList();
    }

    updateTrendChart() {
        const data = this.generateTrendData();
        const canvas = document.getElementById('trendChart');
        if (canvas) {
            canvas.width = 500;
            canvas.height = 250;
            chartJS.drawLineChart('trendChart', data);
        }
    }

    updatePieChart() {
        const data = this.generatePieData();
        const canvas = document.getElementById('pieChart');
        if (canvas) {
            canvas.width = 280;
            canvas.height = 280;
            chartJS.drawPieChart('pieChart', data);
        }
    }

    updateAlertList() {
        const alerts = [
            { type: 'info', icon: '📢', content: '系统就绪，数据正常' },
            { type: 'success', icon: '✅', content: '雷达数据同步完成' },
            { type: 'info', icon: '📊', content: '已完成15条数据记录' },
            { type: 'warning', icon: '⚠️', content: '检测到1条待处理预警' },
        ];

        const alertList = document.getElementById('alertList');
        alertList.innerHTML = alerts.map(alert => `
            <div class="alert-item ${alert.type}">
                <span class="alert-icon">${alert.icon}</span>
                <span class="alert-content">${alert.content}</span>
            </div>
        `).join('');
    }

    generateTrendData() {
        const hours = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30'];
        return hours.map(hour => ({
            label: hour,
            value: 20 + Math.floor(Math.random() * 30)
        }));
    }

    generatePieData() {
        return [
            { label: '民航', value: 45 },
            { label: '军机', value: 25 },
            { label: '无人机', value: 18 },
            { label: '舰船', value: 12 }
        ];
    }

    refreshMainChart() {
        const chartType = document.getElementById('chartType').value;
        const dataSource = document.getElementById('dataSource').value;

        const canvas = document.getElementById('mainChart');
        canvas.width = 800;
        canvas.height = 400;

        let data = [];

        if (dataSource === 'radar') {
            data = [
                { label: '08:00', value: 250 },
                { label: '08:30', value: 280 },
                { label: '09:00', value: 310 },
                { label: '09:30', value: 295 },
                { label: '10:00', value: 320 },
                { label: '10:30', value: 275 },
                { label: '11:00', value: 305 },
                { label: '11:30', value: 288 }
            ];
        } else if (dataSource === 'missile') {
            data = [
                { label: '测试1', value: 8500 },
                { label: '测试2', value: 9200 },
                { label: '测试3', value: 8800 },
                { label: '测试4', value: 9100 },
                { label: '测试5', value: 8900 }
            ];
        } else if (dataSource === 'defense') {
            data = [
                { label: '防御1', value: 95 },
                { label: '防御2', value: 88 },
                { label: '防御3', value: 97 },
                { label: '防御4', value: 92 },
                { label: '防御5', value: 99 }
            ];
        }

        if (chartType === 'line') {
            chartJS.drawLineChart('mainChart', data);
        } else if (chartType === 'bar') {
            chartJS.drawBarChart('mainChart', data);
        } else if (chartType === 'pie') {
            chartJS.drawPieChart('mainChart', data);
        } else if (chartType === 'scatter') {
            const scatterData = data.map((d, i) => ({
                x: i * 50 + 20,
                y: d.value,
                category: i % 4
            }));
            chartJS.drawScatterChart('mainChart', scatterData);
        }
    }

    updateChartsOnTabChange() {
        const activeTab = document.querySelector('.tab-content.active').id;
        
        if (activeTab === 'dashboard') {
            this.updateDashboardCharts();
        } else if (activeTab === 'visualize') {
            this.refreshMainChart();
        }
    }
}

const visualizationManager = new VisualizationManager();
