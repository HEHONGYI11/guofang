document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    initTabs();
    initAdditionalStyles();
    console.log('国防数据分析平台已启动');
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

            if (typeof visualizationManager !== 'undefined') {
                visualizationManager.updateChartsOnTabChange();
            }

            if (typeof analyticsManager !== 'undefined' && targetTab === 'analyze') {
                analyticsManager.updateAllStats();
            }
        });
    });
}

function initAdditionalStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .status {
            padding: 4px 10px;
            border-radius: 4px;
            font-size: 0.85rem;
            font-weight: 600;
        }
        .status-normal {
            background: rgba(0, 255, 136, 0.2);
            color: #00ff88;
        }
        .status-warning {
            background: rgba(255, 170, 0, 0.2);
            color: #ffaa00;
        }
        .status-success {
            background: rgba(0, 136, 255, 0.2);
            color: #0088ff;
        }

        canvas {
            max-width: 100%;
            height: auto;
        }
    `;
    document.head.appendChild(style);
}

window.addEventListener('error', (event) => {
    console.error('系统错误:', event.error);
});

console.log('=================================');
console.log('国防数据分析平台 v1.0');
console.log('主题: 科技守卫家园');
console.log('=================================');
console.log('模块加载状态:');
console.log('- 数据管理模块: ✓');
console.log('- 可视化模块: ✓');
console.log('- 数据分析模块: ✓');
console.log('=================================');
