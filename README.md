
<div align="center">

# ⚡ DRIVEHUB

### Intelligence in Motion

**Virtual Electric Vehicle Embedded Control System**

![ESP32](https://img.shields.io/badge/ESP32-Embedded_System-E7352C?style=for-the-badge)
![C++](https://img.shields.io/badge/C++-Firmware-00599C?style=for-the-badge&logo=cplusplus)
![JavaScript](https://img.shields.io/badge/JavaScript-Simulation-F7DF1E?style=for-the-badge&logo=javascript)
![Wokwi](https://img.shields.io/badge/Wokwi-Virtual_Hardware-00979D?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Completed-22C55E?style=for-the-badge)

An embedded systems project exploring electric vehicle control,
battery monitoring, thermal management, fault detection
and real-time telemetry visualization.

</div>

---

## 📖 Project Overview

DRIVEHUB is a virtual electric vehicle embedded control system
designed to demonstrate fundamental automotive embedded systems
and electric vehicle control concepts.

The project combines an ESP32-based virtual hardware simulation
with an interactive web dashboard that independently reproduces
the vehicle control and safety logic.

It provides a hardware-free environment for exploring EV
powertrain control, sensor interfacing, driving modes,
battery management and safety mechanisms.

---

## ✨ Key Features

- ESP32-based embedded control system
- Virtual accelerator and speed control
- Three intelligent driving modes
- PWM-based motor output simulation
- Battery charge monitoring
- Estimated driving range
- Motor temperature monitoring
- Automatic power derating
- Critical fault detection
- Emergency shutdown mechanism
- Latched safety protection
- Conditional safety reset
- SSD1306 OLED digital dashboard
- Interactive web-based command center
- Real-time telemetry graphs
- Diagnostic event history
- Responsive desktop and mobile interface

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Accelerator Input] --> D[ESP32 Controller]
    B[Battery Sensor] --> D
    C[Temperature Sensor] --> D
    E[Driving Mode Button] --> D
    F[Emergency Stop Button] --> D

    D --> G[Vehicle Control Logic]
    G --> H[Safety Controller]
    H --> I[PWM Motor Output]
    H --> J[LED Status Indicators]
    H --> K[Buzzer]
    H --> L[OLED Dashboard]

    M[Browser Input Controls] --> N[JavaScript Simulation Engine]
    N --> O[Digital Speedometer]
    N --> P[Telemetry Analytics]
    N --> Q[Diagnostic Event History]
```

The ESP32 firmware and browser dashboard operate as independent
simulations implementing equivalent control concepts.

---

## 🔧 Virtual Hardware Components

| Component | Purpose |
|---|---|
| ESP32 | Main embedded controller |
| Potentiometer 1 | Accelerator input |
| Potentiometer 2 | Battery charge simulation |
| Potentiometer 3 | Motor temperature simulation |
| SSD1306 OLED | Digital vehicle display |
| Push buttons | Mode selection and emergency control |
| Green LED | Normal operation |
| Yellow LED | Warning or derated operation |
| Red LED | Critical shutdown |
| Blue LED | PWM motor output representation |
| Buzzer | Critical fault alert |

---

## 📌 ESP32 Pin Configuration

| Component | GPIO |
|---|---|
| Accelerator input | GPIO 34 |
| Battery input | GPIO 35 |
| Temperature input | GPIO 32 |
| Green LED | GPIO 25 |
| Yellow LED | GPIO 26 |
| Red LED | GPIO 27 |
| Buzzer | GPIO 23 |
| Driving mode button | GPIO 18 |
| Emergency stop / reset | GPIO 19 |
| Motor PWM output | GPIO 33 |
| OLED SDA | GPIO 21 |
| OLED SCL | GPIO 22 |

---

## 🏎️ Driving Modes

| Mode | Maximum Speed | Acceleration |
|---|---:|---:|
| ECO | 80 km/h | 5 km/h/s |
| NORMAL | 120 km/h | 10 km/h/s |
| SPORT | 180 km/h | 20 km/h/s |

ECO mode prioritizes conservative performance, NORMAL mode
provides balanced performance, and SPORT mode enables the
highest simulated acceleration and speed.

---

## 🔋 Battery Management

The battery monitoring subsystem provides three operating states:

| Battery Charge | Operating State |
|---|---|
| Above 20% | Normal |
| Above 10% to 20% | Derated |
| 10% or below | Shutdown |

Estimated range is calculated using a simplified simulation model:

**Estimated Range (km) = Battery Percentage × 2**

This is an educational estimation rather than a physical
battery range prediction model.

---

## 🌡️ Thermal Management

| Motor Temperature | Operating State |
|---|---|
| Below 80°C | Normal |
| 80°C to below 100°C | Derated |
| 100°C or above | Shutdown |

During derated operation, the target vehicle speed is limited
to a maximum of 40 km/h.

---

## 🛡️ Safety and Diagnostics

DRIVEHUB implements a three-state safety control system.

```mermaid
stateDiagram-v2
    [*] --> NORMAL
    NORMAL --> DERATED: Warning detected
    DERATED --> NORMAL: Warning cleared
    NORMAL --> SHUTDOWN: Critical fault
    DERATED --> SHUTDOWN: Critical fault
    SHUTDOWN --> NORMAL: Safe manual reset
```

### Diagnostic Fault Codes

| Code | Description | Severity |
|---|---|---|
| B000 | Normal operation | Normal |
| B001 | Low battery | Warning |
| B002 | Critical battery charge | Critical |
| T001 | High motor temperature | Warning |
| T002 | Critical motor overheating | Critical |
| S001 | Emergency stop activated | Critical |
| S002 | Safety shutdown latched | Critical |

### Safety Reset Conditions

The controller permits a manual reset only when:

- Accelerator is at 0%.
- Battery charge is above 20%.
- Motor temperature is below 80°C.
- Vehicle has effectively stopped.

Critical shutdown immediately disables the simulated motor
PWM output while the vehicle speed gradually decreases.

---

## 💻 Web Dashboard

The DRIVEHUB command center provides:

- Digital speedometer
- Interactive vehicle illustration
- Battery charge visualization
- Estimated range display
- Motor temperature monitoring
- Driving mode selection
- Accelerator control
- Emergency stop and safety reset
- Live telemetry charts
- Diagnostic fault history

The dashboard uses vanilla HTML, CSS and JavaScript without
external frontend frameworks.

---

## 🛠️ Technology Stack

| Technology | Application |
|---|---|
| ESP32 | Embedded control |
| Arduino C++ | Firmware development |
| Wokwi | Virtual hardware simulation |
| ADC | Analog sensor interfacing |
| PWM | Motor output simulation |
| I2C | OLED communication |
| HTML5 | Dashboard structure |
| CSS3 | Styling and responsive design |
| JavaScript | Vehicle simulation logic |
| SVG | Vehicle and speedometer graphics |
| Canvas API | Telemetry graphs |
| GitHub | Source code hosting |

---

## 📂 Project Structure

```text
DRIVEHUB/
│
├── firmware/
│   ├── sketch.ino
│   ├── diagram.json
│   └── libraries.txt
│
├── dashboard/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
└── README.md
```

---

## 🚀 Getting Started

### Run the Web Dashboard

1. Download or clone this repository.
2. Open the dashboard folder.
3. Open index.html in a web browser.
4. Select a driving mode.
5. Adjust accelerator, battery and temperature inputs.
6. Observe vehicle behavior and diagnostic events.

No additional software dependencies are required for the
web dashboard.

### Run the ESP32 Simulation

1. Visit https://wokwi.com/
2. Create a new ESP32 project.
3. Copy the contents of firmware/sketch.ino.
4. Copy firmware/diagram.json into the Wokwi diagram file.
5. Install the libraries listed in firmware/libraries.txt.
6. Start the simulation.

---

## 🧪 Testing and Validation

The browser dashboard was manually tested across 30 checks.

| Test Category | Passed |
|---|---:|
| Driving mode and speed control | 8/8 |
| Battery, thermal and safety systems | 12/12 |
| UI and responsive design | 10/10 |
| Total | 30/30 |

Testing includes speed limits, gradual acceleration,
fault detection, emergency shutdown, safety reset,
telemetry visualization and responsive layouts.

These results represent manual simulation testing,
not physical automotive hardware validation.

---

## 🎯 Engineering Concepts Demonstrated

- Embedded C++ programming
- Microcontroller-based system design
- Analog-to-digital conversion
- Pulse-width modulation
- I2C communication
- Finite-state machine concepts
- Sensor interfacing
- Fault detection and diagnostics
- Safety interlock logic
- Electric vehicle control fundamentals
- Real-time data visualization
- System testing and validation

---

## 🔮 Future Enhancements

- CAN bus communication simulation
- MQTT-based telemetry integration
- ESP32-to-dashboard communication
- Real battery management hardware
- Current and voltage sensing
- State-of-charge estimation
- Regenerative braking simulation
- RTOS-based task scheduling
- Persistent diagnostic data storage
- Physical motor controller integration

---

## 👩‍💻 Developer

**Kashish Vasa**

Electronics and Communication Engineering

Interests: Embedded Systems | Electric Vehicles | IoT |
Microcontrollers | Automotive Electronics

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0077B5?style=for-the-badge&logo=linkedin)](https://www.linkedin.com/in/kashish-vasa-11453b2b1/)

[![GitHub](https://img.shields.io/badge/GitHub-Portfolio-181717?style=for-the-badge&logo=github)](https://github.com/KashishVasa)

---

## ⚠️ Disclaimer

DRIVEHUB is an educational virtual embedded systems project.
It is not an automotive-certified controller, a production
battery management system or a substitute for real-world
vehicle safety systems.

---

<div align="center">

### ⚡ DRIVEHUB

**Intelligence in Motion**

Designed and Developed by Kashish Vasa

⭐ Star this repository if you find the project useful.

</div>
