class DataManager {
    constructor() {
        this.data = [];
        this.currentPage = 1;
        this.pageSize = 10;
        this.searchQuery = '';
        this.filterType = '';
        this.init();
    }

    init() {
        this.loadSampleData();
        this.bindEvents();
        this.updateTable();
        this.updateStats();
    }

    loadSampleData() {
        const sampleData = [
            { id: 1, type: 'radar', time: '2026-05-24 08:00:00', param1: '250', param2: '45', param3: '120', status: '正常' },
            { id: 2, type: 'radar', time: '2026-05-24 08:05:00', param1: '280', param2: '52', param3: '135', status: '正常' },
            { id: 3, type: 'radar', time: '2026-05-24 08:10:00', param1: '310', param2: '38', param3: '118', status: '正常' },
            { id: 4, type: 'missile', time: '2026-05-24 08:15:00', param1: '8500', param2: '2.5', param3: '98', status: '测试中' },
            { id: 5, type: 'missile', time: '2026-05-24 08:20:00', param1: '9200', param2: '2.8', param3: '99', status: '测试中' },
            { id: 6, type: 'defense', time: '2026-05-24 08:25:00', param1: '100', param2: '85', param3: '95', status: '正常' },
            { id: 7, type: 'alert', time: '2026-05-24 08:30:00', param1: '低', param2: '东北', param3: '150', status: '已处理' },
            { id: 8, type: 'radar', time: '2026-05-24 08:35:00', param1: '295', param2: '48', param3: '125', status: '正常' },
            { id: 9, type: 'missile', time: '2026-05-24 08:40:00', param1: '8800', param2: '2.6', param3: '97', status: '完成' },
            { id: 10, type: 'defense', time: '2026-05-24 08:45:00', param1: '98', param2: '82', param3: '93', status: '正常' },
            { id: 11, type: 'radar', time: '2026-05-24 08:50:00', param1: '320', param2: '55', param3: '140', status: '正常' },
            { id: 12, type: 'alert', time: '2026-05-24 08:55:00', param1: '中', param2: '东南', param3: '80', status: '处理中' },
            { id: 13, type: 'radar', time: '2026-05-24 09:00:00', param1: '275', param2: '42', param3: '115', status: '正常' },
            { id: 14, type: 'missile', time: '2026-05-24 09:05:00', param1: '9100', param2: '2.7', param3: '98', status: '测试中' },
            { id: 15, type: 'defense', time: '2026-05-24 09:10:00', param1: '100', param2: '88', param3: '97', status: '正常' },
        ];
        this.data = [...sampleData];
    }

    bindEvents() {
        document.getElementById('importBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.importData(e.target.files[0]);
        });

        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportData();
        });

        document.getElementById('clearBtn').addEventListener('click', () => {
            if (confirm('确定要清空所有数据吗？')) {
                this.data = [];
                this.updateTable();
                this.updateStats();
            }
        });

        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.searchQuery = e.target.value;
            this.currentPage = 1;
            this.updateTable();
        });

        document.getElementById('filterSelect').addEventListener('change', (e) => {
            this.filterType = e.target.value;
            this.currentPage = 1;
            this.updateTable();
        });

        document.getElementById('prevPage').addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.updateTable();
            }
        });

        document.getElementById('nextPage').addEventListener('click', () => {
            const filtered = this.getFilteredData();
            const maxPage = Math.ceil(filtered.length / this.pageSize);
            if (this.currentPage < maxPage) {
                this.currentPage++;
                this.updateTable();
            }
        });
    }

    getFilteredData() {
        return this.data.filter(item => {
            const matchesSearch = !this.searchQuery || 
                item.id.toString().includes(this.searchQuery) ||
                item.type.includes(this.searchQuery) ||
                item.time.includes(this.searchQuery) ||
                item.status.includes(this.searchQuery);
            const matchesFilter = !this.filterType || item.type === this.filterType;
            return matchesSearch && matchesFilter;
        });
    }

    updateTable() {
        const filtered = this.getFilteredData();
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        const pageData = filtered.slice(start, end);

        const tbody = document.getElementById('dataTableBody');
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');
        const pageInfo = document.getElementById('pageInfo');
        const maxPage = Math.ceil(filtered.length / this.pageSize);

        if (pageData.length === 0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="7">暂无数据</td></tr>';
        } else {
            tbody.innerHTML = pageData.map(item => {
                const typeNames = {
                    radar: '雷达数据',
                    missile: '导弹数据',
                    defense: '防御数据',
                    alert: '预警数据'
                };

                let statusClass = '';
                if (item.status.includes('正常')) statusClass = 'status-normal';
                else if (item.status.includes('测试') || item.status.includes('处理')) statusClass = 'status-warning';
                else if (item.status.includes('完成') || item.status.includes('已处理')) statusClass = 'status-success';

                return `
                    <tr>
                        <td>${item.id}</td>
                        <td>${typeNames[item.type] || item.type}</td>
                        <td>${item.time}</td>
                        <td>${item.param1}</td>
                        <td>${item.param2}</td>
                        <td>${item.param3}</td>
                        <td><span class="status ${statusClass}">${item.status}</span></td>
                    </tr>
                `;
            }).join('');
        }

        prevBtn.disabled = this.currentPage <= 1;
        nextBtn.disabled = this.currentPage >= maxPage;
        pageInfo.textContent = `第 ${this.currentPage} / ${maxPage} 页`;

        document.getElementById('recordCount').textContent = this.data.length;
    }

    updateStats() {
        const radarCount = this.data.filter(d => d.type === 'radar').length;
        const missileCount = this.data.filter(d => d.type === 'missile').length;
        const defenseCount = this.data.filter(d => d.type === 'defense').length;
        const alertCount = this.data.filter(d => d.type === 'alert').length;

        document.getElementById('statRadar').textContent = radarCount;
        document.getElementById('statMissile').textContent = missileCount;
        document.getElementById('statDefense').textContent = defenseCount;
        document.getElementById('statAlert').textContent = alertCount;
    }

    importData(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                if (file.name.endsWith('.json')) {
                    const imported = JSON.parse(e.target.result);
                    this.data = [...this.data, ...imported];
                } else if (file.name.endsWith('.csv')) {
                    const lines = e.target.result.split('\n');
                    const headers = lines[0].split(',');
                    for (let i = 1; i < lines.length; i++) {
                        const values = lines[i].split(',');
                        if (values.length >= 7) {
                            this.data.push({
                                id: parseInt(values[0]) || Date.now(),
                                type: values[1],
                                time: values[2],
                                param1: values[3],
                                param2: values[4],
                                param3: values[5],
                                status: values[6]
                            });
                        }
                    }
                }
                this.updateTable();
                this.updateStats();
                alert('数据导入成功！');
            } catch (error) {
                alert('数据导入失败: ' + error.message);
            }
        };
        reader.readAsText(file);
    }

    exportData() {
        const dataStr = JSON.stringify(this.data, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'defense_data_' + new Date().toISOString().split('T')[0] + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    addData(item) {
        const newId = Math.max(...this.data.map(d => d.id), 0) + 1;
        this.data.push({
            id: newId,
            ...item,
            time: new Date().toLocaleString('zh-CN')
        });
        this.updateTable();
        this.updateStats();
    }

    getDataByType(type) {
        return this.data.filter(d => d.type === type);
    }

    getAllData() {
        return [...this.data];
    }
}

const dataManager = new DataManager();
