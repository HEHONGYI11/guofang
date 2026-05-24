class RadarSystem {
    constructor() {
        this.canvas = document.getElementById('radarCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.isRunning = false;
        this.angle = 0;
        this.targets = [];
        this.maxRange = 250;
        this.animationId = null;
        this.lastUpdate = Date.now();
        this.init();
    }

    init() {
        this.setupCanvas();
        this.drawStaticElements();
        this.bindEvents();
        this.startSimulation();
    }

    setupCanvas() {
        const container = this.canvas.parentElement;
        const size = Math.min(container.clientWidth, 500);
        this.canvas.width = size;
        this.canvas.height = size;
        this.centerX = size / 2;
        this.centerY = size / 2;
        this.radius = size / 2 - 10;
    }

    bindEvents() {
        document.getElementById('radarToggle').addEventListener('click', () => this.toggle());
        document.getElementById('radarReset').addEventListener('click', () => this.reset());
        window.addEventListener('resize', () => {
            this.setupCanvas();
            this.drawStaticElements();
        });
    }

    toggle() {
        this.isRunning = !this.isRunning;
        const btn = document.getElementById('radarToggle');
        btn.textContent = this.isRunning ? '停止雷达' : '启动雷达';
        btn.classList.toggle('btn-danger', this.isRunning);

        if (this.isRunning) {
            this.animate();
        } else {
            cancelAnimationFrame(this.animationId);
        }
    }

    reset() {
        this.isRunning = false;
        this.targets = [];
        this.angle = 0;
        document.getElementById('radarToggle').textContent = '启动雷达';
        document.getElementById('radarToggle').classList.remove('btn-danger');
        document.getElementById('targetTableBody').innerHTML = '<tr class="empty-row"><td colspan="6">暂无目标</td></tr>';
        document.getElementById('targetCount').textContent = '0';
        this.drawStaticElements();
    }

    drawStaticElements() {
        this.ctx.strokeStyle = 'rgba(0, 255, 136, 0.2)';
        this.ctx.lineWidth = 1;

        for (let i = 1; i <= 4; i++) {
            this.ctx.beginPath();
            this.ctx.arc(this.centerX, this.centerY, (this.radius * i) / 4, 0, Math.PI * 2);
            this.ctx.stroke();
        }

        this.ctx.beginPath();
        this.ctx.moveTo(this.centerX, this.centerY - this.radius);
        this.ctx.lineTo(this.centerX, this.centerY + this.radius);
        this.ctx.moveTo(this.centerX - this.radius, this.centerY);
        this.ctx.lineTo(this.centerX + this.radius, this.centerY);
        this.ctx.stroke();

        const directions = ['N', 'E', 'S', 'W'];
        directions.forEach((dir, index) => {
            const angle = (index * Math.PI) / 2;
            const x = this.centerX + Math.sin(angle) * (this.radius + 15);
            const y = this.centerY - Math.cos(angle) * (this.radius + 15);
            this.ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';
            this.ctx.font = '14px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(dir, x, y);
        });
    }

    startSimulation() {
        setInterval(() => {
            if (Math.random() < 0.03) {
                this.addTarget();
            }
        }, 1000);

        setInterval(() => {
            this.updateTargets();
        }, 100);
    }

    addTarget() {
        const maxTargets = 8;
        if (this.targets.length >= maxTargets) return;

        const angle = Math.random() * Math.PI * 2;
        const distance = 30 + Math.random() * 200;
        const speed = 50 + Math.random() * 150;
        const bearingChange = (Math.random() - 0.5) * 0.02;

        const threatLevel = this.calculateThreat(distance, speed);
        const types = ['民航', '军用飞机', '无人机', '舰船', '不明目标'];
        const type = types[Math.floor(Math.random() * types.length)];

        this.targets.push({
            id: this.targets.length + 1,
            distance: distance,
            angle: angle,
            speed: speed,
            bearingChange: bearingChange,
            threatLevel: threatLevel,
            type: type,
            lastSeen: Date.now(),
            trail: []
        });

        this.updateTargetTable();
        this.updateThreatLevel();
    }

    calculateThreat(distance, speed) {
        if (distance < 50 && speed > 100) return 'high';
        if (distance < 100 && speed > 50) return 'medium';
        return 'low';
    }

    updateTargets() {
        const now = Date.now();

        this.targets = this.targets.filter(target => {
            const age = now - target.lastSeen;
            if (age > 5000 && Math.random() < 0.1) {
                return false;
            }

            target.angle += target.bearingChange;
            target.trail.push({
                x: target.distance * Math.cos(target.angle),
                y: target.distance * Math.sin(target.angle)
            });

            if (target.trail.length > 20) {
                target.trail.shift();
            }

            if (Math.random() < 0.05) {
                target.speed = Math.max(20, Math.min(200, target.speed + (Math.random() - 0.5) * 20));
            }

            target.threatLevel = this.calculateThreat(target.distance, target.speed);
            target.lastSeen = now;

            return true;
        });

        this.updateTargetTable();
    }

    updateTargetTable() {
        const tbody = document.getElementById('targetTableBody');
        const targetCountEl = document.getElementById('targetCount');

        targetCountEl.textContent = this.targets.length;

        if (this.targets.length === 0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="6">暂无目标</td></tr>';
            return;
        }

        tbody.innerHTML = this.targets.map(target => {
            const azimuth = ((target.angle * 180 / Math.PI) % 360 + 360) % 360;
            const threatClass = `threat-${target.threatLevel}`;
            const threatText = target.threatLevel === 'high' ? '高' : target.threatLevel === 'medium' ? '中' : '低';

            return `
                <tr>
                    <td>T${String(target.id).padStart(2, '0')}</td>
                    <td>${target.distance.toFixed(1)}</td>
                    <td>${azimuth.toFixed(1)}</td>
                    <td>${target.speed.toFixed(0)}</td>
                    <td class="${threatClass}">${threatText}</td>
                    <td>${target.type}</td>
                </tr>
            `;
        }).join('');
    }

    updateThreatLevel() {
        const threatLevelEl = document.getElementById('threatLevel');
        const hasHighThreat = this.targets.some(t => t.threatLevel === 'high');
        const hasMediumThreat = this.targets.some(t => t.threatLevel === 'medium');

        if (hasHighThreat) {
            threatLevelEl.textContent = '高';
            threatLevelEl.style.color = '#ff4444';
        } else if (hasMediumThreat) {
            threatLevelEl.textContent = '中';
            threatLevelEl.style.color = '#ffaa00';
        } else {
            threatLevelEl.textContent = '低';
            threatLevelEl.style.color = '#00ff88';
        }
    }

    animate() {
        if (!this.isRunning) return;

        this.ctx.fillStyle = 'rgba(0, 10, 0, 0.1)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.targets.forEach(target => {
            const x = this.centerX + (target.distance / this.maxRange) * this.radius * Math.sin(target.angle);
            const y = this.centerY - (target.distance / this.maxRange) * this.radius * Math.cos(target.angle);

            if (x > 0 && x < this.canvas.width && y > 0 && y < this.canvas.height) {
                const gradient = this.ctx.createRadialGradient(x, y, 0, x, y, 8);
                gradient.addColorStop(0, target.threatLevel === 'high' ? 'rgba(255, 68, 68, 1)' :
                                           target.threatLevel === 'medium' ? 'rgba(255, 170, 0, 1)' :
                                           'rgba(0, 255, 136, 1)');
                gradient.addColorStop(1, 'rgba(0, 255, 136, 0)');

                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(x, y, 8, 0, Math.PI * 2);
                this.ctx.fill();

                if (target.trail.length > 1) {
                    this.ctx.strokeStyle = 'rgba(0, 255, 136, 0.3)';
                    this.ctx.lineWidth = 1;
                    this.ctx.beginPath();
                    target.trail.forEach((point, i) => {
                        const px = this.centerX + (point.x / this.maxRange) * this.radius;
                        const py = this.centerY - (point.y / this.maxRange) * this.radius;
                        if (i === 0) {
                            this.ctx.moveTo(px, py);
                        } else {
                            this.ctx.lineTo(px, py);
                        }
                    });
                    this.ctx.stroke();
                }
            }
        });

        const sweepGradient = this.ctx.createConicGradient(this.angle, this.centerX, this.centerY);
        sweepGradient.addColorStop(0, 'rgba(0, 255, 136, 0.4)');
        sweepGradient.addColorStop(0.1, 'rgba(0, 255, 136, 0)');
        sweepGradient.addColorStop(1, 'rgba(0, 255, 136, 0)');

        this.ctx.fillStyle = sweepGradient;
        this.ctx.beginPath();
        this.ctx.moveTo(this.centerX, this.centerY);
        this.ctx.arc(this.centerX, this.centerY, this.radius, this.angle - 0.5, this.angle);
        this.ctx.closePath();
        this.ctx.fill();

        this.angle += 0.02;
        if (this.angle > Math.PI * 2) {
            this.angle -= Math.PI * 2;
        }

        this.animationId = requestAnimationFrame(() => this.animate());
    }
}

const radarSystem = new RadarSystem();
