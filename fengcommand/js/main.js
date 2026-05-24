document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    initTabs();
    initTime();
    startClock();
    console.log('锋芒军事指挥控制系统已启动');
}

function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.dataset.tab;

            tabButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');

            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === targetTab) {
                    content.classList.add('active');
                }
            });

            if (typeof onTabChange === 'function') {
                onTabChange(targetTab);
            }
        });
    });
}

function onTabChange(tabName) {
    console.log(`切换到标签页: ${tabName}`);

    if (tabName === 'radar' && radarSystem) {
        if (!radarSystem.isRunning) {
            radarSystem.setupCanvas();
            radarSystem.drawStaticElements();
        }
    }
}

function initTime() {
    updateTime();
}

function startClock() {
    setInterval(updateTime, 1000);
}

function updateTime() {
    const timeEl = document.getElementById('currentTime');
    if (timeEl) {
        const now = new Date();
        timeEl.textContent = now.toTimeString().split(' ')[0];
    }
}

window.addEventListener('error', (event) => {
    console.error('系统错误:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('未处理的Promise错误:', event.reason);
});

console.log('=================================');
console.log('锋芒军事指挥控制系统 v1.0');
console.log('主题: 科技守卫家园');
console.log('=================================');
console.log('模块加载状态:');
console.log('- 雷达监控系统: ✓');
console.log('- 通信指挥系统: ✓');
console.log('- 预警响应系统: ✓');
console.log('=================================');
