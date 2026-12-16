
/* =========================================
   DRIVEHUB — Intelligence in Motion
   Virtual EV Simulation Engine
   Developed by Kashish Vasa
   ========================================= */

"use strict";

const $ = (id) => document.getElementById(id);

/* DRIVING MODE CONFIGURATION */

const modes = {
    ECO: {
        limit: 80,
        acceleration: 5,
        color: "#39e89c"
    },
    NORMAL: {
        limit: 120,
        acceleration: 10,
        color: "#00e5ff"
    },
    SPORT: {
        limit: 180,
        acceleration: 20,
        color: "#fb923c"
    }
};

/* VEHICLE STATE */

const vehicle = {
    mode: "ECO",
    throttle: 0,
    battery: 100,
    temperature: 20,
    speed: 0,
    targetSpeed: 0,
    pwm: 0,
    range: 200,
    safety: "NORMAL",
    faultCode: "B000",
    faultMessage: "No active faults",
    emergency: false,
    shutdownLatched: false
};

const history = {
    speed: [],
    battery: [],
    temperature: []
};

const MAX_HISTORY = 60;

let lastFaultCode = "B000";
let lastTime = performance.now();

/* =========================================
   CLOCK
   ========================================= */

function updateClock() {
    $("clock").textContent =
        new Date().toLocaleTimeString("en-GB");
}

updateClock();
setInterval(updateClock, 1000);

/* =========================================
   SPEEDOMETER TICKS
   ========================================= */

function createGaugeTicks() {

    const group = $("gaugeTicks");
    const namespace = "http://www.w3.org/2000/svg";

    group.replaceChildren();

    const path = $("speedArc");
    const length = path.getTotalLength();

    for (let speed = 0; speed <= 180; speed += 10) {

        const point = path.getPointAtLength(
            length * speed / 180
        );

        const dx = point.x - 160;
        const dy = point.y - 139.55;

        const distance = Math.hypot(dx, dy);

        const ux = dx / distance;
        const uy = dy / distance;

        const major = speed % 30 === 0;

        const line = document.createElementNS(
            namespace,
            "line"
        );

        line.setAttribute("x1", point.x - ux * 12);
        line.setAttribute("y1", point.y - uy * 12);

        line.setAttribute(
            "x2",
            point.x - ux * (major ? 23 : 18)
        );

        line.setAttribute(
            "y2",
            point.y - uy * (major ? 23 : 18)
        );

        line.setAttribute(
            "stroke",
            major ? "#94a3b8" : "#475569"
        );

        line.setAttribute(
            "stroke-width",
            major ? 2 : 1
        );

        group.appendChild(line);

        if (major) {

            const text = document.createElementNS(
                namespace,
                "text"
            );

            text.setAttribute("x", point.x - ux * 35);
            text.setAttribute("y", point.y - uy * 35);

            text.setAttribute("text-anchor", "middle");
            text.setAttribute("dominant-baseline", "middle");

            text.textContent = speed;

            group.appendChild(text);
        }
    }
}

createGaugeTicks();

/* =========================================
   DIAGNOSTIC EVENT LOGGER
   ========================================= */

function addLog(event, code, severity = "INFO") {

    const row = document.createElement("tr");

    const time = new Date().toLocaleTimeString("en-GB");

    const values = [time, event, code];

    values.forEach((value) => {

        const cell = document.createElement("td");

        cell.textContent = value;

        row.appendChild(cell);
    });

    const severityCell = document.createElement("td");
    const badge = document.createElement("span");

    badge.className =
        `severity ${severity.toLowerCase()}`;

    badge.textContent = severity;

    severityCell.appendChild(badge);
    row.appendChild(severityCell);

    $("eventLog").prepend(row);

    while ($("eventLog").children.length > 50) {
        $("eventLog").lastElementChild.remove();
    }
}

$("eventLog").replaceChildren();

addLog(
    "DRIVEHUB simulation initialized",
    "B000",
    "SUCCESS"
);

$("clearLogs").addEventListener("click", () => {

    $("eventLog").replaceChildren();

    addLog(
        "Diagnostic history cleared",
        "—",
        "INFO"
    );
});

/* =========================================
   INPUT CONTROLS
   ========================================= */

function readInputs() {

    vehicle.throttle =
        Number($("throttleInput").value);

    vehicle.battery =
        Number($("batteryInput").value);

    vehicle.temperature =
        Number($("temperatureInput").value);

    $("throttleOutput").textContent =
        `${vehicle.throttle}%`;

    $("batteryOutput").textContent =
        `${vehicle.battery}%`;

    $("temperatureOutput").textContent =
        `${vehicle.temperature}°C`;
}

function updateSlider(slider, color) {

    const min = Number(slider.min);
    const max = Number(slider.max);
    const value = Number(slider.value);

    const percent =
        ((value - min) / (max - min)) * 100;

    slider.style.background =
        `linear-gradient(
            to right,
            ${color} 0%,
            ${color} ${percent}%,
            #2b3b50 ${percent}%,
            #2b3b50 100%
        )`;
}

function updateSliders() {

    updateSlider(
        $("throttleInput"),
        "#00e5ff"
    );

    updateSlider(
        $("batteryInput"),
        "#39e89c"
    );

    updateSlider(
        $("temperatureInput"),
        "#fb923c"
    );
}

[
    "throttleInput",
    "batteryInput",
    "temperatureInput"
].forEach((id) => {

    $(id).addEventListener("input", () => {

        readInputs();
        updateSliders();
        evaluateSafety();
        calculateTarget();
        renderDashboard();
    });
});

/* =========================================
   DRIVING MODE SELECTION
   ========================================= */

document.querySelectorAll(".mode-button")
    .forEach((button) => {

        button.addEventListener("click", () => {

            const selectedMode = button.dataset.mode;

            if (vehicle.mode === selectedMode) {
                return;
            }

            vehicle.mode = selectedMode;

            document.querySelectorAll(".mode-button")
                .forEach((item) => {

                    item.classList.toggle(
                        "active",
                        item.dataset.mode === selectedMode
                    );
                });

            addLog(
                `Driving mode changed to ${selectedMode}`,
                "—",
                "INFO"
            );

            calculateTarget();
            renderDashboard();
        });
    });

/* =========================================
   SAFETY AND FAULT DETECTION
   ========================================= */

function setFault(state, code, message) {

    vehicle.safety = state;
    vehicle.faultCode = code;
    vehicle.faultMessage = message;

    if (state === "SHUTDOWN") {

        vehicle.shutdownLatched = true;
        vehicle.pwm = 0;
    }

    if (lastFaultCode !== code) {

        let severity = "SUCCESS";

        if (state === "DERATED") {
            severity = "WARNING";
        }

        if (state === "SHUTDOWN") {
            severity = "CRITICAL";
        }

        addLog(message, code, severity);

        lastFaultCode = code;
    }
}

function evaluateSafety() {

    if (vehicle.emergency) {

        setFault(
            "SHUTDOWN",
            "S001",
            "Emergency stop activated"
        );

    } else if (vehicle.temperature >= 100) {

        setFault(
            "SHUTDOWN",
            "T002",
            "Critical motor overheating"
        );

    } else if (vehicle.battery <= 10) {

        setFault(
            "SHUTDOWN",
            "B002",
            "Critical battery charge"
        );

    } else if (vehicle.shutdownLatched) {

        setFault(
            "SHUTDOWN",
            "S002",
            "Safety shutdown latched. Reset required."
        );

    } else if (vehicle.temperature >= 80) {

        setFault(
            "DERATED",
            "T001",
            "High motor temperature. Power limited."
        );

    } else if (vehicle.battery <= 20) {

        setFault(
            "DERATED",
            "B001",
            "Low battery. Power limited."
        );

    } else {

        setFault(
            "NORMAL",
            "B000",
            "No active faults"
        );
    }
}

/* =========================================
   EMERGENCY STOP
   ========================================= */

$("emergencyStop").addEventListener("click", () => {

    vehicle.emergency = true;
    vehicle.shutdownLatched = true;
    vehicle.targetSpeed = 0;
    vehicle.pwm = 0;

    $("resetMessage").textContent =
        "Emergency shutdown activated.";

    $("resetMessage").style.color = "#ff4567";

    evaluateSafety();
    renderDashboard();
});

/* =========================================
   SAFETY RESET
   ========================================= */

$("resetButton").addEventListener("click", () => {

    readInputs();

    const message = $("resetMessage");

    if (vehicle.throttle !== 0) {

        message.textContent =
            "Reset denied: Set accelerator to 0%.";

        message.style.color = "#ff4567";
        return;
    }

    if (vehicle.battery <= 20) {

        message.textContent =
            "Reset denied: Battery must be above 20%.";

        message.style.color = "#ff4567";
        return;
    }

    if (vehicle.temperature >= 80) {

        message.textContent =
            "Reset denied: Temperature must be below 80°C.";

        message.style.color = "#ff4567";
        return;
    }

    if (vehicle.speed > 0.1) {

        message.textContent =
            "Reset denied: Wait until vehicle stops.";

        message.style.color = "#ff4567";
        return;
    }

    vehicle.emergency = false;
    vehicle.shutdownLatched = false;

    evaluateSafety();
    calculateTarget();
    renderDashboard();

    message.textContent =
        "Safety controller successfully reset.";

    message.style.color = "#39e89c";

    addLog(
        "Manual safety reset completed",
        "B000",
        "SUCCESS"
    );
});

/* =========================================
   TARGET SPEED CALCULATION
   ========================================= */

function calculateTarget() {

    const mode = modes[vehicle.mode];

    let target =
        (vehicle.throttle / 100) * mode.limit;

    if (vehicle.safety === "DERATED") {
        target = Math.min(target, 40);
    }

    if (vehicle.safety === "SHUTDOWN") {
        target = 0;
    }

    vehicle.targetSpeed = target;
}

/* =========================================
   VEHICLE PHYSICS SIMULATION
   ========================================= */

function updateVehicle(deltaTime) {

    calculateTarget();

    let acceleration =
        modes[vehicle.mode].acceleration;

    const deceleration = 20;

    if (vehicle.safety === "DERATED") {

        acceleration = Math.min(
            acceleration,
            5
        );
    }

    if (vehicle.speed < vehicle.targetSpeed) {

        vehicle.speed += acceleration * deltaTime;

        vehicle.speed = Math.min(
            vehicle.speed,
            vehicle.targetSpeed
        );

    } else if (vehicle.speed > vehicle.targetSpeed) {

        vehicle.speed -= deceleration * deltaTime;

        vehicle.speed = Math.max(
            vehicle.speed,
            vehicle.targetSpeed
        );
    }

    vehicle.speed = Math.max(
        0,
        Math.min(180, vehicle.speed)
    );

    vehicle.range = vehicle.battery * 2;

    vehicle.pwm =
        vehicle.safety === "SHUTDOWN"
            ? 0
            : Math.floor(vehicle.speed * 255 / 180);
}

/* =========================================
   DASHBOARD RENDERING
   ========================================= */

function setIndicator(id, color) {

    $(id).className = `indicator ${color}`;
}

function renderDashboard() {

    const mode = modes[vehicle.mode];

    /* Speedometer */

    $("speedValue").textContent =
        String(Math.round(vehicle.speed))
            .padStart(3, "0");

    $("speedArc").setAttribute(
        "stroke-dasharray",
        `${vehicle.speed} 180`
    );

    $("driveMode").textContent =
        `${vehicle.mode} MODE`;

    $("driveMode").style.color = mode.color;

    $("modeBadge").textContent = vehicle.mode;

    $("modeBadge").style.setProperty(
        "color",
        mode.color,
        "important"
    );

    $("targetSpeed").textContent =
        `${Math.round(vehicle.targetSpeed)} km/h`;

    const effectiveLimit =
        vehicle.safety === "SHUTDOWN"
            ? 0
            : vehicle.safety === "DERATED"
                ? 40
                : mode.limit;

    $("speedLimit").textContent =
        `${effectiveLimit} km/h`;

    $("pwmValue").textContent =
        `${vehicle.pwm} / 255`;

    /* Battery */

    $("batteryValue").textContent =
        vehicle.battery;

    $("batteryBar").style.width =
        `${vehicle.battery}%`;

    $("rangeValue").textContent =
        vehicle.battery * 2;

    $("carBattery").setAttribute(
        "width",
        152 * vehicle.battery / 100
    );

    let batteryColor = "#39e89c";
    let batteryStatus = "HEALTHY";
    let batteryIndicator = "green";

    if (vehicle.battery <= 10) {

        batteryColor = "#ff4567";
        batteryStatus = "CRITICAL";
        batteryIndicator = "red";

    } else if (vehicle.battery <= 20) {

        batteryColor = "#facc15";
        batteryStatus = "LOW BATTERY";
        batteryIndicator = "yellow";
    }

    $("batteryBar").style.background = batteryColor;

    $("carBattery").setAttribute(
        "fill",
        batteryColor
    );

    $("batteryStatus").textContent = batteryStatus;
    $("batteryStatus").style.color = batteryColor;

    setIndicator(
        "batteryIndicator",
        batteryIndicator
    );

    /* Temperature */

    $("temperatureValue").textContent =
        vehicle.temperature;

    $("temperatureBar").style.width =
        `${vehicle.temperature - 20}%`;

    let thermalColor = "#39e89c";
    let thermalStatus = "NORMAL";
    let thermalIndicator = "green";

    if (vehicle.temperature >= 100) {

        thermalColor = "#ff4567";
        thermalStatus = "OVERHEATING";
        thermalIndicator = "red";

    } else if (vehicle.temperature >= 80) {

        thermalColor = "#facc15";
        thermalStatus = "HIGH TEMPERATURE";
        thermalIndicator = "yellow";
    }

    $("temperatureStatus").textContent =
        thermalStatus;

    $("temperatureStatus").style.color =
        thermalColor;

    setIndicator(
        "thermalIndicator",
        thermalIndicator
    );

    /* Safety */

    $("safetyState").textContent =
        vehicle.safety;

    $("safetyState").className =
        `metric-value safety-value ${vehicle.safety.toLowerCase()}`;

    $("faultCode").textContent =
        vehicle.faultCode;

    $("faultMessage").textContent =
        vehicle.faultMessage;

    $("safetyDisplay").className =
        `safety-display ${vehicle.safety.toLowerCase()}`;

    if (vehicle.safety === "NORMAL") {

        $("safetyTitle").textContent =
            "SYSTEM NORMAL";

        setIndicator("controllerIndicator", "green");

        setIndicator(
            "motorIndicator",
            vehicle.pwm > 0 ? "green" : "off"
        );

    } else if (vehicle.safety === "DERATED") {

        $("safetyTitle").textContent =
            "POWER LIMITED";

        setIndicator("controllerIndicator", "yellow");
        setIndicator("motorIndicator", "yellow");

    } else {

        $("safetyTitle").textContent =
            "SYSTEM SHUTDOWN";

        setIndicator("controllerIndicator", "red");
        setIndicator("motorIndicator", "off");
    }
}

/* =========================================
   LIVE TELEMETRY GRAPHS
   ========================================= */

function drawChart(canvasId, data, max, color, unit) {

    const canvas = $(canvasId);
    const ctx = canvas.getContext("2d");

    const width = canvas.width;
    const height = canvas.height;

    const padding = {
        left: 50,
        right: 15,
        top: 18,
        bottom: 30
    };

    const plotWidth =
        width - padding.left - padding.right;

    const plotHeight =
        height - padding.top - padding.bottom;

    ctx.clearRect(0, 0, width, height);

    ctx.font = "12px Consolas";
    ctx.lineWidth = 1;

    /* Horizontal grid */

    for (let i = 0; i <= 4; i++) {

        const y =
            padding.top + plotHeight * i / 4;

        const value =
            Math.round(max - max * i / 4);

        ctx.strokeStyle = "#24364c";

        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "right";

        ctx.fillText(
            value + unit,
            padding.left - 7,
            y + 4
        );
    }

    /* Time axis */

    ctx.fillStyle = "#64748b";
    ctx.textAlign = "left";

    ctx.fillText(
        "History",
        padding.left,
        height - 8
    );

    ctx.textAlign = "right";

    ctx.fillText(
        "Now",
        width - padding.right,
        height - 8
    );

    if (data.length < 2) {
        return;
    }

    const points = data.map((value, index) => ({

        x: padding.left +
            plotWidth * index / (MAX_HISTORY - 1),

        y: padding.top +
            plotHeight * (1 - value / max)
    }));

    /* Gradient fill */

    const gradient = ctx.createLinearGradient(
        0,
        padding.top,
        0,
        height
    );

    gradient.addColorStop(0, color + "40");
    gradient.addColorStop(1, color + "00");

    ctx.beginPath();

    ctx.moveTo(
        points[0].x,
        height - padding.bottom
    );

    points.forEach((point) => {
        ctx.lineTo(point.x, point.y);
    });

    ctx.lineTo(
        points[points.length - 1].x,
        height - padding.bottom
    );

    ctx.closePath();

    ctx.fillStyle = gradient;
    ctx.fill();

    /* Telemetry line */

    ctx.beginPath();

    points.forEach((point, index) => {

        if (index === 0) {
            ctx.moveTo(point.x, point.y);
        } else {
            ctx.lineTo(point.x, point.y);
        }
    });

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;

    ctx.shadowColor = color;
    ctx.shadowBlur = 7;

    ctx.stroke();

    ctx.shadowBlur = 0;
}

function recordTelemetry() {

    history.speed.push(vehicle.speed);
    history.battery.push(vehicle.battery);
    history.temperature.push(vehicle.temperature);

    Object.values(history).forEach((data) => {

        if (data.length > MAX_HISTORY) {
            data.shift();
        }
    });

    drawChart(
        "speedChart",
        history.speed,
        180,
        "#00e5ff",
        ""
    );

    drawChart(
        "temperatureChart",
        history.temperature,
        120,
        "#fb923c",
        "°"
    );

    drawChart(
        "batteryChart",
        history.battery,
        100,
        "#39e89c",
        "%"
    );
}

/* =========================================
   SIDEBAR NAVIGATION
   ========================================= */

document.querySelectorAll(".nav-link")
    .forEach((link) => {

        link.addEventListener("click", () => {

            document.querySelectorAll(".nav-link")
                .forEach((item) => {

                    item.classList.remove("active");
                });

            link.classList.add("active");
        });
    });

/* =========================================
   MAIN SIMULATION LOOP
   ========================================= */

function simulationLoop(currentTime) {

    const deltaTime = Math.min(
        (currentTime - lastTime) / 1000,
        0.25
    );

    lastTime = currentTime;

    readInputs();
    evaluateSafety();
    updateVehicle(deltaTime);
    renderDashboard();

    requestAnimationFrame(simulationLoop);
}

/* =========================================
   INITIALIZATION
   ========================================= */

readInputs();
updateSliders();
evaluateSafety();
renderDashboard();

recordTelemetry();

setInterval(recordTelemetry, 1000);

requestAnimationFrame(simulationLoop);

console.log(
    "DRIVEHUB — Intelligence in Motion"
);

console.log(
    "Virtual EV simulation engine initialized."
);

/* END OF DRIVEHUB SIMULATION ENGINE */
