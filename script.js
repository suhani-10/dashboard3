// CONFIGURATION
// REPLACE 'YOUR_WEB_APP_URL_HERE' with the actual URL you get after deploying the Apps Script
const API_URL = 'https://script.google.com/macros/s/AKfycbzuzQWPc85A9RSJ3mdtYj7NGym8rCOjunMGAMluVEf9k4hssAGrVxwfXG4d1RzYcLoE/exec';

// State
let sheetData = [];
let sheetHeaders = [];
let filteredData = [];
let closedQueries = new Set();
let queriesResolved = 0;

// DOM Elements
const tableBody = document.querySelector('#data-table tbody');
const refreshBtn = document.getElementById('refresh-btn');
const modal = document.getElementById('edit-modal');
const closeModalSpan = document.querySelector('.close-modal');
const searchInput = document.getElementById('search-input');
const queryModal = document.getElementById('query-modal');
const closeQueryModalSpan = document.querySelector('.close-query-modal');

// Chart instances
let pieChart, barChart, histogramChart;

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    loadClosedQueries();
    fetchData();
    initNavigation();
    initCharts();
    
    document.getElementById('back-btn').addEventListener('click', () => {
        document.getElementById('page-loader').style.display = 'flex';
        setTimeout(() => {
            document.getElementById('query-section').style.display = 'none';
            document.getElementById('dashboard-section').style.display = 'block';
            document.getElementById('page-loader').style.display = 'none';
        }, 2000);
    });
    
    document.getElementById('close-all-btn').addEventListener('click', closeAllQueries);
});

// Load closed queries from localStorage
function loadClosedQueries() {
    const saved = localStorage.getItem('closedQueries');
    if (saved) {
        closedQueries = new Set(JSON.parse(saved));
        queriesResolved = closedQueries.size;
    }
}

// Save closed queries to localStorage
function saveClosedQueries() {
    localStorage.setItem('closedQueries', JSON.stringify([...closedQueries]));
}

// Navigation
function initNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            const section = link.dataset.section;
            document.querySelectorAll('.content-section').forEach(s => s.style.display = 'none');
            
            if (section === 'analytics') {
                document.getElementById('analytics-section').style.display = 'block';
                updateCharts();
            } else if (section === 'dashboard') {
                document.getElementById('dashboard-section').style.display = 'block';
            }
        });
    });
}

// Search functionality
searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    if (searchTerm) {
        filteredData = sheetData.filter(row => {
            const email = (row.Email || '').toLowerCase();
            const phone = (row.Phone || '').toLowerCase();
            return email.includes(searchTerm) || phone.includes(searchTerm);
        });
    } else {
        filteredData = sheetData;
    }
    renderTable();
});

// Refresh Button
refreshBtn.addEventListener('click', fetchData);

// Close Modal (kept just in case we re-enable features)
closeModalSpan.onclick = () => {
    modal.style.display = "none";
}
closeQueryModalSpan.onclick = () => {
    queryModal.style.display = "none";
}
window.onclick = (event) => {
    if (event.target == modal) {
        modal.style.display = "none";
    }
    if (event.target == queryModal) {
        queryModal.style.display = "none";
    }
}

// Fetch Data from Google Sheets
async function fetchData() {
    if (API_URL === 'YOUR_WEB_APP_URL_HERE') {
        // alert("Please set the API_URL in script.js to your Google Apps Script Web App URL.");
        // Mock data for demonstration
        mockData();
        return;
    }

    try {
        refreshBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';
        const response = await fetch(API_URL);
        const data = await response.json();

        sheetData = data;
        filteredData = data;
        if (data.length > 0) {
            // We expect specific headers but let's see what comes back
            sheetHeaders = ['Date', 'Email', 'Phone', 'Message'];
            renderTable();
            updateStats();
        }
    } catch (error) {
        console.error('Error fetching data:', error);
        alert('Failed to load data. Ensure "doGet" is implemented in your Apps Script.');
    } finally {
        refreshBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Refresh';
    }
}

// Mock Data (Fallback if no URL)
function mockData() {
    sheetHeaders = ['Date', 'Email', 'Phone', 'Message'];
    sheetData = [
        { Date: '2023-10-27T10:00:00.000Z', Email: 'john@example.com', Phone: '1234567890', Message: 'Interested in services' },
        { Date: '2023-10-26T14:30:00.000Z', Email: 'jane@test.com', Phone: '9876543210', Message: 'Callback requested' },
        { Date: '2023-10-27T09:15:00.000Z', Email: 'mike@demo.com', Phone: '5555555555', Message: 'Pricing inquiry' }
    ];
    filteredData = sheetData;
    renderTable();
    updateStats();
}

// Render Table
function renderTable() {
    tableBody.innerHTML = '';
    console.log('Sheet Data:', sheetData);

    // Group by user (email/phone) and date
    const grouped = {};
    const dataToRender = filteredData.length > 0 || searchInput.value ? filteredData : sheetData;
    
    dataToRender.forEach(row => {
        const dateValue = row.Date || row.date || row.timestamp || row.Timestamp;
        const date = dateValue ? new Date(dateValue).toLocaleDateString() : '';
        const email = row.Email || row.email || '';
        const phone = row.Phone || row.phone || '';
        const messages = row.Messages || row.messages || [];
        
        const key = `${email}_${phone}_${date}`;
        
        if (!grouped[key]) {
            grouped[key] = {
                date: date,
                email: email,
                phone: phone,
                messages: []
            };
        }
        
        if (Array.isArray(messages)) {
            grouped[key].messages.push(...messages);
        } else if (messages) {
            grouped[key].messages.push(messages);
        }
    });

    console.log('Grouped Data:', grouped);

    // Create rows from grouped data (newest first)
    const sortedGroups = Object.values(grouped).sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
    });

    sortedGroups.forEach(group => {
        const rowKey = `${group.email}_${group.phone}_${group.date}`;
        const isClosed = closedQueries.has(rowKey);
        
        const tr = document.createElement('tr');
        
        const tdDate = document.createElement('td');
        tdDate.textContent = group.date;
        tr.appendChild(tdDate);
        
        const tdEmail = document.createElement('td');
        tdEmail.textContent = group.email;
        tr.appendChild(tdEmail);
        
        const tdPhone = document.createElement('td');
        tdPhone.textContent = group.phone;
        tr.appendChild(tdPhone);
        
        // Message column with Queries dropdown
        const tdMsg = document.createElement('td');
        const queriesDropdown = document.createElement('div');
        queriesDropdown.className = 'queries-dropdown';
        
        const dropdownBtn = document.createElement('button');
        dropdownBtn.className = 'dropdown-btn';
        dropdownBtn.innerHTML = '<i class="fa-solid fa-messages"></i> View Queries';
        dropdownBtn.onclick = (e) => {
            e.stopPropagation();
            showAllQueries(group.messages, rowKey);
        };
        
        const dropdownMenu = document.createElement('div');
        dropdownMenu.className = 'dropdown-menu';
        
        queriesDropdown.appendChild(dropdownBtn);
        queriesDropdown.appendChild(dropdownMenu);
        tdMsg.appendChild(queriesDropdown);
        tr.appendChild(tdMsg);
        
        // Status column
        const tdStatus = document.createElement('td');
        tdStatus.textContent = isClosed ? 'Chat Closed' : 'Open';
        tdStatus.style.color = isClosed ? '#10b981' : '#f59e0b';
        tdStatus.style.fontWeight = '600';
        tr.appendChild(tdStatus);
        
        // Action column
        const tdAction = document.createElement('td');
        if (!isClosed) {
            const closeBtn = document.createElement('button');
            closeBtn.className = 'btn-close-query';
            closeBtn.innerHTML = '<i class="fa-solid fa-times-circle"></i> Close Query';
            closeBtn.onclick = () => closeQuery(rowKey);
            tdAction.appendChild(closeBtn);
        }
        tr.appendChild(tdAction);
        
        tableBody.appendChild(tr);
    });
    
    // Close dropdowns when clicking outside
    document.addEventListener('click', () => {
        document.querySelectorAll('.dropdown-menu').forEach(menu => {
            menu.style.display = 'none';
        });
    });
}

function showQueryModal(title, content) {
    document.getElementById('query-modal-title').textContent = title;
    document.getElementById('query-modal-content').textContent = content;
    queryModal.style.display = 'block';
}

function showQueryView(title, content) {
    document.getElementById('page-loader').style.display = 'flex';
    setTimeout(() => {
        document.getElementById('query-view-title').textContent = title;
        document.getElementById('query-view-content').textContent = content;
        document.getElementById('dashboard-section').style.display = 'none';
        document.getElementById('analytics-section').style.display = 'none';
        document.getElementById('query-section').style.display = 'block';
        document.getElementById('page-loader').style.display = 'none';
    }, 2000);
}

let currentQueryRowKey = '';

function showAllQueries(messages, rowKey) {
    currentQueryRowKey = rowKey;
    document.getElementById('page-loader').style.display = 'flex';
    setTimeout(() => {
        const queryListContent = document.getElementById('query-list-content');
        queryListContent.innerHTML = '';
        
        for (let i = 0; i < Math.min(5, messages.length); i++) {
            const queryItem = document.createElement('div');
            queryItem.className = 'query-item';
            
            const queryText = document.createElement('div');
            queryText.className = 'query-text';
            queryText.innerHTML = `<strong>Query ${i + 1}:</strong> ${messages[i]}`;
            
            queryItem.appendChild(queryText);
            queryListContent.appendChild(queryItem);
        }
        
        document.getElementById('dashboard-section').style.display = 'none';
        document.getElementById('analytics-section').style.display = 'none';
        document.getElementById('query-section').style.display = 'block';
        document.getElementById('page-loader').style.display = 'none';
    }, 2000);
}

function closeAllQueries() {
    closedQueries.add(currentQueryRowKey);
    queriesResolved++;
    saveClosedQueries();
    updateStats();
    
    document.getElementById('page-loader').style.display = 'flex';
    setTimeout(() => {
        document.getElementById('query-section').style.display = 'none';
        document.getElementById('dashboard-section').style.display = 'block';
        document.getElementById('page-loader').style.display = 'none';
        renderTable();
        updateCharts();
    }, 2000);
}

function closeQuery(rowKey) {
    closedQueries.add(rowKey);
    queriesResolved++;
    saveClosedQueries();
    updateStats();
    renderTable();
    updateCharts();
}

// Update Stats Cards
function updateStats() {
    // Total Messages
    document.getElementById('total-users').innerText = sheetData.length;

    // Active Chats - total minus closed
    const activeCount = Object.keys(getGroupedData()).length - closedQueries.size;
    document.getElementById('active-chats').innerText = Math.max(0, activeCount);

    // New Today
    const today = new Date().toLocaleDateString();
    const newTodayCount = sheetData.filter(row => {
        try {
            return new Date(row['Date']).toLocaleDateString() === today;
        } catch (e) { return false; }
    }).length;
    document.getElementById('new-today').innerText = newTodayCount;
    
    // Queries Resolved
    document.getElementById('queries-resolved').innerText = queriesResolved;
}

function getGroupedData() {
    const grouped = {};
    sheetData.forEach(row => {
        const dateValue = row.Date || row.date || row.timestamp || row.Timestamp;
        const date = dateValue ? new Date(dateValue).toLocaleDateString() : '';
        const email = row.Email || row.email || '';
        const phone = row.Phone || row.phone || '';
        const key = `${email}_${phone}_${date}`;
        if (!grouped[key]) grouped[key] = true;
    });
    return grouped;
}

// Update Data in Google Sheet - DISABLED
async function updateData(updates) {
    alert("Editing is disabled because the current Google Apps Script only supports adding new rows.");
}

// Initialize Charts
function initCharts() {
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: {
                labels: { color: '#f8fafc' }
            }
        }
    };

    pieChart = new Chart(document.getElementById('pieChart'), {
        type: 'pie',
        data: {
            labels: ['Open Queries', 'Closed Queries'],
            datasets: [{
                data: [0, 0],
                backgroundColor: ['#f59e0b', '#10b981'],
                borderColor: '#1e293b',
                borderWidth: 2
            }]
        },
        options: chartOptions
    });

    barChart = new Chart(document.getElementById('barChart'), {
        type: 'bar',
        data: {
            labels: ['Open Queries', 'Closed Queries'],
            datasets: [{
                label: 'Count',
                data: [0, 0],
                backgroundColor: ['#f59e0b', '#10b981'],
                borderColor: ['#f59e0b', '#10b981'],
                borderWidth: 1
            }]
        },
        options: {
            ...chartOptions,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                }
            }
        }
    });

    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        last7Days.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    }

    histogramChart = new Chart(document.getElementById('histogramChart'), {
        type: 'bar',
        data: {
            labels: last7Days,
            datasets: [
                {
                    label: 'Total Queries',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: '#3b82f6',
                    borderColor: '#3b82f6',
                    borderWidth: 1
                },
                {
                    label: 'Open Queries',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: '#f59e0b',
                    borderColor: '#f59e0b',
                    borderWidth: 1
                },
                {
                    label: 'Closed Queries',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: '#10b981',
                    borderColor: '#10b981',
                    borderWidth: 1
                }
            ]
        },
        options: {
            ...chartOptions,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8', stepSize: 1 },
                    grid: { color: '#334155' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                }
            }
        }
    });
}

// Update Charts
function updateCharts() {
    const totalQueries = Object.keys(getGroupedData()).length;
    const closedCount = closedQueries.size;
    const openCount = totalQueries - closedCount;

    pieChart.data.datasets[0].data = [openCount, closedCount];
    pieChart.update();

    barChart.data.datasets[0].data = [openCount, closedCount];
    barChart.update();

    // Histogram - calculate total, open and closed queries for last 7 days
    const totalData = [0, 0, 0, 0, 0, 0, 0];
    const openData = [0, 0, 0, 0, 0, 0, 0];
    const closedData = [0, 0, 0, 0, 0, 0, 0];
    
    const grouped = getGroupedData();
    Object.keys(grouped).forEach(key => {
        const dateStr = key.split('_')[2];
        const queryDate = new Date(dateStr);
        const today = new Date();
        
        for (let i = 0; i < 7; i++) {
            const checkDate = new Date();
            checkDate.setDate(today.getDate() - (6 - i));
            
            if (queryDate.toLocaleDateString() === checkDate.toLocaleDateString()) {
                totalData[i]++;
                if (closedQueries.has(key)) {
                    closedData[i]++;
                } else {
                    openData[i]++;
                }
            }
        }
    });
    
    histogramChart.data.datasets[0].data = totalData;
    histogramChart.data.datasets[1].data = openData;
    histogramChart.data.datasets[2].data = closedData;
    histogramChart.update();
}
