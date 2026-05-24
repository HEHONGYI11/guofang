class WarningSystem {
    constructor() {
        this.currentLevel = 'safe';
        this.responseTimes = [];
        this.totalAlerts = 0;
        this.isRunning = false;
        this.actionTimers = new Map();
        this.init();
    }

    init() {
        this.bindEvents();
        this.startSimulation();
        this.log('info', '预警响应系统已启动');
    }

    bindEvents() {
        document.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                this.executeAction(action);
            });
        });

        document.querySelectorAll('.level-item').forEach(item => {
            item.addEventListener('click', () => {
                const level = item.dataset.level;
                this.setAlertLevel(level);
            });
        });
    }

    executeAction(action) {
        const actionNames = {
            'defense': '启动防御',
            'evacuate': '疏散撤离',
            'intercept': '拦截作战',
            'comm': '通信协调'
        };

        const startTime = Date.now();
        this.log('warning', `执行${actionNames[action]}预案...`);

        const button = document.querySelector(`[data-action="${action}"]`);
        button.style.opacity = '0.5';
        button.style.pointerEvents = 'none';

        const delay = 1500 + Math.random() * 1500;

        setTimeout(() => {
            const responseTime = (Date.now() - startTime) / 1000;
            this.responseTimes.push(responseTime);
            this.updateResponseStats();

            this.log('success', `${actionNames[action]}预案执行完成，响应时间: ${responseTime.toFixed(1)}秒`);

            button.style.opacity = '1';
            button.style.pointerEvents = 'auto';

            if (this.currentLevel !== 'safe') {
                this.decreaseThreatLevel();
            }
        }, delay);

        this.actionTimers.set(action, setTimeout(() => {
            this.log('info', `${actionNames[action]}预案完成`);
        }, delay + 500));
    }

    setAlertLevel(level) {
        if (level === this.currentLevel) return;

        this.currentLevel = level;
        const alertDisplay = document.getElementById('alertDisplay');
        const alertTitle = alertDisplay.querySelector('.alert-title');
        const alertDescription = alertDisplay.querySelector('.alert-description');

        const levels = {
            'safe': { title: '系统安全', desc: '当前无威胁', class: 'safe' },
            'low': { title: '低威胁警报', desc: '发现可疑目标', class: 'low' },
            'medium': { title: '中等威胁警报', desc: '威胁正在接近', class: 'medium' },
            'high': { title: '高威胁警报', desc: '立即采取行动', class: 'high' },
            'critical': { title: '危急警报', desc: '全面防御启动', class: 'critical' }
        };

        const levelConfig = levels[level];

        alertDisplay.className = 'alert-display ' + levelConfig.class;
        alertTitle.textContent = levelConfig.title;
        alertDescription.textContent = levelConfig.desc;

        document.querySelectorAll('.level-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.level === level) {
                item.classList.add('active');
            }
        });

        const logType = level === 'safe' ? 'info' : level === 'low' || level === 'medium' ? 'warning' : 'danger';
        this.log(logType, `警报级别提升至: ${levelConfig.title}`);

        this.totalAlerts++;
        document.getElementById('totalAlerts').textContent = this.totalAlerts;

        this.updateGlobalThreatLevel(level);
    }

    decreaseThreatLevel() {
        const levels = ['safe', 'low', 'medium', 'high', 'critical'];
        const currentIndex = levels.indexOf(this.currentLevel);

        if (currentIndex > 0) {
            const newLevel = levels[currentIndex - 1];
            this.setAlertLevel(newLevel);
            this.log('success', `威胁等级降低: ${newLevel}`);
        }
    }

    updateResponseStats() {
        if (this.responseTimes.length === 0) return;

        const avgResponse = this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length;
        document.getElementById('responseTime').textContent = avgResponse.toFixed(1) + 's';

        const successRate = Math.min(100, 85 + Math.random() * 15);
        document.getElementById('successRate').textContent = successRate.toFixed(0) + '%';
    }

    updateGlobalThreatLevel(level) {
        const threatLevelEl = document.getElementById('threatLevel');
        const threatLevels = {
            'safe': { text: '低', color: '#00ff88' },
            'low': { text: '低', color: '#88ff88' },
            'medium': { text: '中', color: '#ffaa00' },
            'high': { text: '高', color: '#ff4444' },
            'critical': { text: '危急', color: '#ff0000' }
        };

        threatLevelEl.textContent = threatLevels[level].text;
        threatLevelEl.style.color = threatLevels[level].color;
    }

    startSimulation() {
        setInterval(() => {
            if (Math.random() < 0.1) {
                this.simulateThreatEvent();
            }
        }, 8000);
    }

    simulateThreatEvent() {
        const levels = ['low', 'medium', 'high', 'critical'];
        const weights = [0.4, 0.3, 0.2, 0.1];

        let random = Math.random();
        let level = 'safe';

        for (let i = 0; i < levels.length; i++) {
            if (random < weights[i]) {
                level = levels[i];
                break;
            }
            random -= weights[i];
        }

        this.setAlertLevel(level);

        setTimeout(() => {
            if (Math.random() < 0.7) {
                this.decreaseThreatLevel();
            }
        }, 5000 + Math.random() * 5000);
    }

    log(type, message) {
        const logContainer = document.getElementById('warningLog');
        const timestamp = this.getCurrentTime();

        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;

        const typeLabels = {
            'info': '[系统]',
            'warning': '[警告]',
            'danger': '[危险]',
            'success': '[成功]'
        };

        logEntry.innerHTML = `
            <span class="log-time">${timestamp}</span>
            <span class="log-type">${typeLabels[type]}</span>
            <span class="log-content">${message}</span>
        `;

        logContainer.appendChild(logEntry);
        logContainer.scrollTop = logContainer.scrollHeight;

        while (logContainer.children.length > 100) {
            logContainer.removeChild(logContainer.firstChild);
        }
    }

    getCurrentTime() {
        const now = new Date();
        return now.toTimeString().split(' ')[0];
    }

    manualAlert() {
        const levels = ['safe', 'low', 'medium', 'high'];
        const currentIndex = levels.indexOf(this.currentLevel);

        if (currentIndex < levels.length - 1) {
            this.setAlertLevel(levels[currentIndex + 1]);
        } else {
            this.log('danger', '已达到最高警报级别');
        }
    }

    resetSystem() {
        this.currentLevel = 'safe';
        this.setAlertLevel('safe');
        this.log('info', '系统已重置');
    }
}

const warningSystem = new WarningSystem();
