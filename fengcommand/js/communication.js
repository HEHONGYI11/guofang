class CommunicationSystem {
    constructor() {
        this.troops = new Map();
        this.commandHistory = [];
        this.transmissionRate = 2.4;
        this.responseDelay = 45;
        this.isRunning = false;
        this.init();
    }

    init() {
        this.loadTroops();
        this.bindEvents();
        this.startSimulation();
        this.log('system', '通信指挥系统初始化完成');
    }

    loadTroops() {
        const troopUnits = document.querySelectorAll('.troop-unit');
        troopUnits.forEach(unit => {
            const id = unit.dataset.id;
            this.troops.set(id, {
                id: id,
                name: unit.querySelector('.unit-name').textContent,
                status: unit.querySelector('.unit-status').textContent.trim(),
                health: parseInt(unit.querySelector('.unit-progress .progress-bar').style.width),
                element: unit
            });
        });
    }

    bindEvents() {
        document.getElementById('sendCommand').addEventListener('click', () => this.sendCommand());

        document.getElementById('commandType').addEventListener('change', (e) => {
            const paramInput = document.getElementById('commandParam');
            const commandType = e.target.value;

            switch(commandType) {
                case 'MOVE':
                    paramInput.placeholder = '输入坐标（如：X:125 Y:87）';
                    break;
                case 'ATTACK':
                    paramInput.placeholder = '输入目标坐标';
                    break;
                case 'DEFEND':
                    paramInput.placeholder = '输入防御阵地编号';
                    break;
                case 'RETREAT':
                    paramInput.placeholder = '输入撤退点坐标';
                    break;
                case 'RECON':
                    paramInput.placeholder = '输入侦察区域';
                    break;
                default:
                    paramInput.placeholder = '指令参数（坐标等）';
            }
        });
    }

    sendCommand() {
        const targetUnit = document.getElementById('targetUnit').value;
        const commandType = document.getElementById('commandType').value;
        const commandParam = document.getElementById('commandParam').value;

        if (!targetUnit || !commandType) {
            this.log('error', '请选择目标和指令类型');
            return;
        }

        const troop = this.troops.get(targetUnit);
        if (!troop || troop.status === '离线') {
            this.log('error', `单位 ${troop?.name || targetUnit} 不在线，无法执行指令`);
            return;
        }

        const commandNames = {
            'MOVE': '移动部署',
            'ATTACK': '攻击任务',
            'DEFEND': '防御阵型',
            'RETREAT': '战术撤退',
            'RECON': '侦察任务'
        };

        const commandName = commandNames[commandType];
        const timestamp = this.getCurrentTime();

        this.log('info', `正在向 ${troop.name} 发送${commandName}指令...`);

        this.simulateTransmission(targetUnit, commandType, commandParam, commandName, timestamp);
    }

    simulateTransmission(targetId, commandType, param, commandName, timestamp) {
        const delay = 500 + Math.random() * 1000;

        setTimeout(() => {
            const success = Math.random() > 0.1;

            if (success) {
                this.log('success', `${this.troops.get(targetId).name} 已接收${commandName}指令${param ? ` (${param})` : ''}`);
                this.updateTroopStatus(targetId, commandType);
                this.updateCommunicationMetrics(true);

                this.commandHistory.push({
                    timestamp: timestamp,
                    target: targetId,
                    type: commandType,
                    param: param,
                    status: 'success'
                });
            } else {
                this.log('error', `${this.troops.get(targetId).name} 指令传输失败，正在重试...`);
                this.updateCommunicationMetrics(false);

                setTimeout(() => {
                    this.log('success', `${this.troops.get(targetId).name} 指令重试成功`);
                    this.updateTroopStatus(targetId, commandType);
                    this.commandHistory.push({
                        timestamp: timestamp,
                        target: targetId,
                        type: commandType,
                        param: param,
                        status: 'success'
                    });
                }, 800);
            }
        }, delay);
    }

    updateTroopStatus(targetId, commandType) {
        const troop = this.troops.get(targetId);
        const progressBar = troop.element.querySelector('.progress-bar');

        switch(commandType) {
            case 'MOVE':
                troop.health = Math.max(60, troop.health - 5);
                break;
            case 'ATTACK':
                troop.health = Math.max(40, troop.health - 15);
                break;
            case 'DEFEND':
                troop.health = Math.min(100, troop.health + 5);
                break;
            case 'RETREAT':
                troop.health = Math.min(100, troop.health + 10);
                break;
            case 'RECON':
                troop.health = Math.max(70, troop.health - 3);
                break;
        }

        progressBar.style.width = troop.health + '%';

        if (troop.health < 30) {
            troop.status = '低电量';
            troop.element.querySelector('.unit-status').textContent = '低电量';
            troop.element.querySelector('.unit-status').className = 'unit-status warning';
        }
    }

    updateCommunicationMetrics(success) {
        if (success) {
            this.transmissionRate = Math.min(5.0, this.transmissionRate + Math.random() * 0.1);
            this.responseDelay = Math.max(20, this.responseDelay - Math.random() * 5);
        } else {
            this.transmissionRate = Math.max(0.5, this.transmissionRate - Math.random() * 0.2);
            this.responseDelay = Math.min(200, this.responseDelay + Math.random() * 20);
        }

        document.getElementById('transmissionRate').textContent = this.transmissionRate.toFixed(1) + ' Mbps';
        document.getElementById('responseDelay').textContent = Math.round(this.responseDelay) + ' ms';
    }

    startSimulation() {
        setInterval(() => {
            this.simulateTroopActivity();
        }, 3000);

        setInterval(() => {
            this.updateSignalStrength();
        }, 5000);
    }

    simulateTroopActivity() {
        this.troops.forEach((troop, id) => {
            if (troop.status !== '离线' && Math.random() < 0.2) {
                const healthChange = (Math.random() - 0.3) * 5;
                troop.health = Math.max(20, Math.min(100, troop.health + healthChange));

                const progressBar = troop.element.querySelector('.progress-bar');
                progressBar.style.width = troop.health + '%';

                if (troop.health < 30 && troop.status !== '低电量') {
                    troop.status = '低电量';
                    troop.element.querySelector('.unit-status').textContent = '低电量';
                    troop.element.querySelector('.unit-status').className = 'unit-status warning';
                } else if (troop.health >= 30 && troop.status === '低电量') {
                    troop.status = '在线';
                    troop.element.querySelector('.unit-status').textContent = '在线';
                    troop.element.querySelector('.unit-status').className = 'unit-status online';
                }
            }
        });
    }

    updateSignalStrength() {
        const signalVariation = (Math.random() - 0.5) * 0.2;
        this.transmissionRate = Math.max(1.0, Math.min(4.0, this.transmissionRate + signalVariation));
        document.getElementById('transmissionRate').textContent = this.transmissionRate.toFixed(1) + ' Mbps';
    }

    log(type, message) {
        const logList = document.getElementById('commandLogList');
        const timestamp = this.getCurrentTime();

        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;

        let typeText = '[指令]';
        if (type === 'system') typeText = '[系统]';
        if (type === 'success') typeText = '[成功]';
        if (type === 'error') typeText = '[错误]';
        if (type === 'info') typeText = '[信息]';

        logEntry.innerHTML = `
            <span class="log-time">${timestamp}</span>
            <span class="log-type">${typeText}</span>
            <span class="log-content">${message}</span>
        `;

        logList.appendChild(logEntry);
        logList.scrollTop = logList.scrollHeight;

        const maxLogs = 50;
        while (logList.children.length > maxLogs) {
            logList.removeChild(logList.firstChild);
        }
    }

    getCurrentTime() {
        const now = new Date();
        return now.toTimeString().split(' ')[0];
    }
}

const communicationSystem = new CommunicationSystem();
