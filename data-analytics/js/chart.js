class ChartJS {
    constructor() {
        this.charts = {};
    }

    drawLineChart(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width || 600;
        const height = canvas.height || 300;
        const padding = { top: 30, right: 30, bottom: 40, left: 50 };

        ctx.clearRect(0, 0, width, height);

        if (!data || data.length === 0) {
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('暂无数据', width / 2, height / 2);
            return;
        }

        const values = data.map(d => d.value);
        const labels = data.map(d => d.label);
        const minVal = Math.min(...values) * 0.9;
        const maxVal = Math.max(...values) * 1.1;
        const range = maxVal - minVal || 1;

        ctx.strokeStyle = '#2a2a4e';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (height - padding.top - padding.bottom) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();

            const val = maxVal - (range * i / 5);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'right';
            ctx.fillText(val.toFixed(1), padding.left - 5, y + 4);
        }

        ctx.strokeStyle = '#2a2a4e';
        ctx.lineWidth = 1;
        for (let i = 0; i < labels.length; i++) {
            const x = padding.left + (width - padding.left - padding.right) * (i / (labels.length - 1 || 1));
            ctx.beginPath();
            ctx.moveTo(x, height - padding.bottom);
            ctx.lineTo(x, height - padding.bottom + 5);
            ctx.stroke();

            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], x, height - 10);
        }

        const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
        gradient.addColorStop(0, 'rgba(0, 136, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 136, 255, 0)');

        ctx.beginPath();
        ctx.moveTo(padding.left, height - padding.bottom);
        
        data.forEach((d, i) => {
            const x = padding.left + (width - padding.left - padding.right) * (i / (data.length - 1 || 1));
            const y = padding.top + (height - padding.top - padding.bottom) * ((maxVal - d.value) / range);
            
            if (i === 0) {
                ctx.lineTo(x, y);
            } else {
                const prevX = padding.left + (width - padding.left - padding.right) * ((i - 1) / (data.length - 1 || 1));
                const cpX = (prevX + x) / 2;
                ctx.quadraticCurveTo(prevX, data[i - 1].y || (padding.top + (height - padding.top - padding.bottom) * ((maxVal - data[i - 1].value) / range)), cpX, (data[i - 1].y || (padding.top + (height - padding.top - padding.bottom) * ((maxVal - data[i - 1].value) / range)) + y) / 2);
                data[i].y = y;
            }
        });
        
        ctx.lineTo(padding.left + (width - padding.left - padding.right) * ((data.length - 1) / (data.length - 1 || 1)), height - padding.bottom);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        data.forEach((d, i) => {
            const x = padding.left + (width - padding.left - padding.right) * (i / (data.length - 1 || 1));
            const y = padding.top + (height - padding.top - padding.bottom) * ((maxVal - d.value) / range);
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.strokeStyle = '#0088ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        data.forEach((d, i) => {
            const x = padding.left + (width - padding.left - padding.right) * (i / (data.length - 1 || 1));
            const y = padding.top + (height - padding.top - padding.bottom) * ((maxVal - d.value) / range);
            
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#0088ff';
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    }

    drawPieChart(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width || 300;
        const height = canvas.height || 300;
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(width, height) / 2 - 30;

        ctx.clearRect(0, 0, width, height);

        if (!data || data.length === 0) {
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('暂无数据', centerX, centerY);
            return;
        }

        const total = data.reduce((sum, d) => sum + d.value, 0);
        let startAngle = -Math.PI / 2;

        const colors = ['#0088ff', '#00ff88', '#ffaa00', '#ff4444', '#aa00ff', '#ff00aa'];

        data.forEach((d, i) => {
            const sliceAngle = (d.value / total) * Math.PI * 2;
            const endAngle = startAngle + sliceAngle;

            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, radius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = colors[i % colors.length];
            ctx.fill();

            const midAngle = startAngle + sliceAngle / 2;
            const labelX = centerX + Math.cos(midAngle) * (radius * 0.65);
            const labelY = centerY + Math.sin(midAngle) * (radius * 0.65);

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(d.value, labelX, labelY);

            startAngle = endAngle;
        });

        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = '#1a1a3e';
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`总计\n${total}`, centerX, centerY);

        const legendY = centerY + radius + 20;
        let legendX = centerX - 100;
        
        data.forEach((d, i) => {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(legendX, legendY, 15, 15);
            
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '12px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(d.label, legendX + 20, legendY + 12);
            
            legendX += 90;
        });
    }

    drawBarChart(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width || 600;
        const height = canvas.height || 300;
        const padding = { top: 30, right: 30, bottom: 40, left: 50 };

        ctx.clearRect(0, 0, width, height);

        if (!data || data.length === 0) {
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('暂无数据', width / 2, height / 2);
            return;
        }

        const values = data.map(d => d.value);
        const labels = data.map(d => d.label);
        const minVal = Math.min(...values) * 0.9;
        const maxVal = Math.max(...values) * 1.1;
        const range = maxVal - minVal || 1;

        ctx.strokeStyle = '#2a2a4e';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (height - padding.top - padding.bottom) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();

            const val = maxVal - (range * i / 5);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'right';
            ctx.fillText(val.toFixed(1), padding.left - 5, y + 4);
        }

        const barWidth = (width - padding.left - padding.right) / data.length * 0.7;
        const gap = (width - padding.left - padding.right) / data.length * 0.3;

        const colors = ['#0088ff', '#00ff88', '#ffaa00', '#ff4444', '#aa00ff'];

        data.forEach((d, i) => {
            const x = padding.left + i * (barWidth + gap) + gap / 2;
            const barHeight = (height - padding.top - padding.bottom) * ((d.value - minVal) / range);
            const y = height - padding.bottom - barHeight;

            const gradient = ctx.createLinearGradient(x, y, x, height - padding.bottom);
            gradient.addColorStop(0, colors[i % colors.length]);
            gradient.addColorStop(1, this.darkenColor(colors[i % colors.length], 30));

            ctx.fillStyle = gradient;
            ctx.fillRect(x, y, barWidth, barHeight);

            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, barWidth, barHeight);

            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], x + barWidth / 2, height - 15);

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 11px Arial';
            ctx.fillText(d.value, x + barWidth / 2, y - 5);
        });
    }

    darkenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.max((num >> 16) - amt, 0);
        const G = Math.max((num >> 8 & 0x00FF) - amt, 0);
        const B = Math.max((num & 0x0000FF) - amt, 0);
        return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }

    drawScatterChart(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width || 600;
        const height = canvas.height || 300;
        const padding = { top: 30, right: 30, bottom: 40, left: 50 };

        ctx.clearRect(0, 0, width, height);

        if (!data || data.length === 0) {
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('暂无数据', width / 2, height / 2);
            return;
        }

        const xValues = data.map(d => d.x);
        const yValues = data.map(d => d.y);
        const minX = Math.min(...xValues) * 0.9;
        const maxX = Math.max(...xValues) * 1.1;
        const minY = Math.min(...yValues) * 0.9;
        const maxY = Math.max(...yValues) * 1.1;
        const xRange = maxX - minX || 1;
        const yRange = maxY - minY || 1;

        ctx.strokeStyle = '#2a2a4e';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (height - padding.top - padding.bottom) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();

            const val = maxY - (yRange * i / 5);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'right';
            ctx.fillText(val.toFixed(1), padding.left - 5, y + 4);
        }

        for (let i = 0; i <= 5; i++) {
            const x = padding.left + (width - padding.left - padding.right) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(x, padding.top);
            ctx.lineTo(x, height - padding.bottom);
            ctx.stroke();

            const val = minX + (xRange * i / 5);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '11px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(val.toFixed(1), x, height - 15);
        }

        const colors = ['#0088ff', '#00ff88', '#ffaa00', '#ff4444'];

        data.forEach((d, i) => {
            const x = padding.left + (width - padding.left - padding.right) * ((d.x - minX) / xRange);
            const y = padding.top + (height - padding.top - padding.bottom) * ((maxY - d.y) / yRange);

            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fillStyle = colors[d.category % colors.length];
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    }
}

const chartJS = new ChartJS();
