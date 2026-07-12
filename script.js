const pages = {
    home: document.getElementById("page-home"),
    dash: document.getElementById("page-dash"),
    loading: document.getElementById("page-loading"),
    result: document.getElementById("page-result")
};

const tempText = document.getElementById("temp");
const ntuText = document.getElementById("ntu");
const timeText = document.getElementById("time");
const scoreText = document.getElementById("score");
const historyRows = document.getElementById("history-rows");

let sessionHistory = [];
let streamInterval = null;
let chartInstance1 = null;
let chartInstance2 = null;
let countdownInterval = null;
let loadingTimeout = null;

function navigateTo(pageKey) {
    Object.keys(pages).forEach(key => pages[key].classList.remove("active"));
    pages[pageKey].classList.add("active");
}

document.getElementById("btn-to-dash").addEventListener("click", () => {
    navigateTo("dash");
    sessionHistory = []; 
    startSensorStreaming();
});

// -----------------------------------------------------
// แก้ไขบั๊กตรงนี้: แยกการทำงานของปุ่มกลับหน้าหลัก กับ ปุ่มวัดค่าใหม่
// -----------------------------------------------------

// 1. ปุ่ม "กลับหน้าหลัก" (อยู่หน้า 2) -> ให้กลับไปหน้า 1
document.getElementById("btn-back-home").addEventListener("click", () => {
    clearInterval(streamInterval); // หยุดเซ็นเซอร์
    navigateTo("home"); // กลับหน้าแรก
});

// 2. ปุ่ม "วัดค่าใหม่" (อยู่หน้า 4) -> ให้กลับมาหน้า 2 แล้วเริ่มวัดใหม่
document.getElementById("btn-back-dash").addEventListener("click", () => {
    clearInterval(streamInterval);
    navigateTo("dash"); // กลับหน้าแดชบอร์ด
    sessionHistory = []; // ล้างประวัติเพื่อวัดล็อตใหม่
    startSensorStreaming(); // เริ่มดึงค่าใหม่
});
// -----------------------------------------------------


function generateMockSensorData() {
    const temp = (Math.random() * (35 - 25) + 25).toFixed(1);
    const ntu = Math.floor(Math.random() * (300 - 50)) + 50;
    const dissolveTime = Math.max(15, Math.min(Math.floor((300 - ntu) * 0.1 + (40 - temp) * 2), 90));
    
    let penalty = 0;
    if (temp < 25 || temp > 29) penalty += Math.abs(temp - 27) * 4;
    if (ntu > 150) penalty += (ntu - 150) * 0.2;
    
    let aiScore = Math.floor(100 - penalty);
    aiScore = Math.max(35, Math.min(aiScore, 99));

    let statusClass = "status-normal", statusText = "ปกติ";
    if (aiScore < 70) { statusClass = "status-abnormal"; statusText = "ผิดปกติ"; }
    else if (aiScore < 90) { statusClass = "status-warning"; statusText = "มีความเสี่ยง"; }

    return { temp, ntu, dissolveTime, score: aiScore, statusClass, statusText };
}

function updateDashboardUI(data) {
    tempText.innerText = `${data.temp} °C`;
    ntuText.innerText = `${data.ntu} NTU`;
    timeText.innerText = `${data.dissolveTime} sec`;
    scoreText.innerText = `${data.score} %`;
}

function startSensorStreaming() {
    if (streamInterval) clearInterval(streamInterval);
    
    const recordData = () => {
        const data = generateMockSensorData();
        const timeStr = new Date().toTimeString().split(' ')[0];
        const record = { time: timeStr, ...data };
        
        updateDashboardUI(record);
        
        sessionHistory.push(record);
        if(sessionHistory.length > 10) sessionHistory.shift();
    };

    recordData(); 
    streamInterval = setInterval(recordData, 5000); 
}

document.getElementById("btn-process").addEventListener("click", () => {
    clearInterval(streamInterval); 
    navigateTo("loading");

    const fillBar = document.querySelector(".progress-bar-fill");
    const countdownText = document.querySelector(".timer-countdown");
    let count = 5;

    fillBar.style.transition = "none";
    fillBar.style.width = "0%";
    
    loadingTimeout = setTimeout(() => {
        fillBar.style.transition = "width 5s linear";
        fillBar.style.width = "100%";
    }, 50);

    countdownInterval = setInterval(() => {
        count--;
        countdownText.innerText = `เหลือเวลาอีก ${count} วินาที`;
        if (count <= 0) {
            clearInterval(countdownInterval);
            renderResultPage();
        }
    }, 1000);
});

document.getElementById("btn-cancel-loading").addEventListener("click", () => {
    clearInterval(countdownInterval);
    clearTimeout(loadingTimeout);
    
    document.querySelector(".timer-countdown").innerText = "เหลือเวลาอีก 5 วินาที";
    document.querySelector(".progress-bar-fill").style.width = "0%";
    document.querySelector(".progress-bar-fill").style.transition = "none";

    navigateTo("dash");
    startSensorStreaming();
});

function renderResultPage() {
    navigateTo("result");

    const latestData = sessionHistory[sessionHistory.length - 1];
    const finalStatus = document.getElementById("final-status");
    const statusBox = document.getElementById("status-box");
    const statusDesc = document.getElementById("status-desc");
    
    statusBox.className = "status-banner " + latestData.statusClass;
    
    if (latestData.score >= 90) {
        finalStatus.innerText = "ปกติ (NORMAL)";
        statusDesc.innerText = "โครงสร้างเม็ดยาและอัตราการละลายอยู่ในเกณฑ์สมบูรณ์ ปลอดภัยตามมาตรฐาน";
    } else if (latestData.score >= 70) {
        finalStatus.innerText = "มีความเสี่ยง (WARNING)";
        statusDesc.innerText = "พบการเบี่ยงเบนเล็กน้อยของอุณหภูมิหรือความขุ่น ควรเฝ้าระวัง";
    } else {
        finalStatus.innerText = "ผิดปกติ (ABNORMAL)";
        statusDesc.innerText = "คำเตือน! ค่าไม่ผ่านมาตรฐาน อาจเกิดจากการปนเปื้อนหรือเสื่อมสภาพ";
    }

    historyRows.innerHTML = "";
    for (let i = sessionHistory.length - 1; i >= 0; i--) {
        const d = sessionHistory[i];
        historyRows.innerHTML += `
            <tr>
                <td>${d.time}</td>
                <td>${d.temp} °C</td>
                <td>${d.ntu} NTU</td>
                <td>${d.dissolveTime} วิ</td>
                <td style="font-weight:600; color:${d.score >= 90 ? '#00ffaa' : d.score >= 70 ? '#ff9f43' : '#ff4d4d'}">${d.score}%</td>
                <td><span class="badge ${d.statusClass}">${d.statusText}</span></td>
            </tr>
        `;
    }

    buildCharts(); 
}

function buildCharts() {
    const timeLabels = sessionHistory.map(d => d.time);
    const temps = sessionHistory.map(d => d.temp);
    const ntus = sessionHistory.map(d => d.ntu);

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#a3b8cc' } } },
        scales: {
            x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#a3b8cc' } },
            y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#a3b8cc' } }
        }
    };

    if (chartInstance1) chartInstance1.destroy();
    chartInstance1 = new Chart(document.getElementById("resultChart1"), {
        type: 'line',
        data: {
            labels: timeLabels,
            datasets: [{ label: 'Temperature (°C)', data: temps, borderColor: '#00e5ff', backgroundColor: 'rgba(0, 229, 255, 0.1)', fill: true, tension: 0.3 }]
        },
        options: chartOptions
    });

    if (chartInstance2) chartInstance2.destroy();
    chartInstance2 = new Chart(document.getElementById("resultChart2"), {
        type: 'bar',
        data: {
            labels: timeLabels,
            datasets: [{ label: 'Turbidity (NTU)', data: ntus, backgroundColor: 'rgba(0, 191, 255, 0.6)', borderColor: '#00bfff', borderWidth: 1 }]
        },
        options: chartOptions
    });
}