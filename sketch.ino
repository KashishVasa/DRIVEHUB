
#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// Pin configuration
#define SPEED_PIN 34
#define BATTERY_PIN 35
#define TEMP_PIN 32

#define GREEN_LED 25
#define YELLOW_LED 26
#define RED_LED 27
#define BUZZER 23

#define MODE_BUTTON 18
#define STOP_BUTTON 19
#define MOTOR_PWM 33

#define OLED_SDA 21
#define OLED_SCL 22

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1

Adafruit_SSD1306 display(
  SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET
);

bool oledReady = false;

// Driving modes
enum DriveMode {
  ECO,
  NORMAL,
  SPORT
};

// Safety states
enum SafetyState {
  SAFE_NORMAL,
  DERATED,
  SHUTDOWN
};

DriveMode currentMode = ECO;
SafetyState safetyState = SAFE_NORMAL;

// Vehicle parameters
int throttle = 0;
int battery = 0;
int temperature = 0;
int targetSpeed = 0;
int pwmValue = 0;
int estimatedRange = 0;

float actualSpeed = 0;
float acceleration = 5.0;
float deceleration = 20.0;

int maxSpeed = 80;
int effectiveSpeedLimit = 80;

// Safety flags
bool emergencyStop = false;
bool shutdownLatched = false;

const char* faultCode = "B000";
const char* faultMessage = "NO ACTIVE FAULT";

// Timing variables
unsigned long lastUpdate = 0;
unsigned long lastDisplay = 0;
unsigned long lastOLED = 0;
unsigned long lastBuzzerTime = 0;
unsigned long startupTime = 0;

bool buzzerActive = false;

// Button structure
struct Button {
  int pin;
  int lastReading;
  int stableState;
  unsigned long lastChange;
};

Button modeButton = {MODE_BUTTON, HIGH, HIGH, 0};
Button stopButton = {STOP_BUTTON, HIGH, HIGH, 0};

// Button debouncing
bool buttonPressed(Button &button) {

  int reading = digitalRead(button.pin);

  if (reading != button.lastReading) {
    button.lastChange = millis();
  }

  button.lastReading = reading;

  if (millis() - button.lastChange >= 50) {

    if (reading != button.stableState) {

      button.stableState = reading;

      if (reading == LOW) {
        return true;
      }
    }
  }

  return false;
}

// Driving mode name
const char* getModeName() {

  switch (currentMode) {
    case ECO: return "ECO";
    case NORMAL: return "NORMAL";
    case SPORT: return "SPORT";
    default: return "UNKNOWN";
  }
}

// Safety state name
const char* getSafetyState() {

  switch (safetyState) {
    case SAFE_NORMAL: return "NORMAL";
    case DERATED: return "DERATED";
    case SHUTDOWN: return "SHUTDOWN";
    default: return "UNKNOWN";
  }
}

// Battery status
const char* getBatteryStatus() {

  if (battery <= 10) return "CRITICAL";
  if (battery <= 20) return "LOW";
  if (battery <= 50) return "MODERATE";

  return "HEALTHY";
}

// Driving mode configuration
void updateModeSettings() {

  switch (currentMode) {

    case ECO:
      maxSpeed = 80;
      acceleration = 5.0;
      break;

    case NORMAL:
      maxSpeed = 120;
      acceleration = 10.0;
      break;

    case SPORT:
      maxSpeed = 180;
      acceleration = 20.0;
      break;
  }
}

// Mode button
void handleModeButton() {

  if (buttonPressed(modeButton)) {

    switch (currentMode) {

      case ECO:
        currentMode = NORMAL;
        break;

      case NORMAL:
        currentMode = SPORT;
        break;

      case SPORT:
        currentMode = ECO;
        break;
    }

    updateModeSettings();

    Serial.print("MODE CHANGED: ");
    Serial.println(getModeName());
  }
}

// Read virtual sensors
void readSensors() {

  throttle = map(analogRead(SPEED_PIN),
                 0, 4095, 0, 100);

  battery = map(analogRead(BATTERY_PIN),
                0, 4095, 0, 100);

  temperature = map(analogRead(TEMP_PIN),
                    0, 4095, 20, 120);

  estimatedRange = battery * 2;
}

// Emergency stop and manual reset
void handleStopButton() {

  if (buttonPressed(stopButton)) {

    readSensors();

    if (shutdownLatched || emergencyStop) {

      if (throttle == 0 &&
          battery > 20 &&
          temperature < 80 &&
          actualSpeed <= 0.1) {

        emergencyStop = false;
        shutdownLatched = false;

        Serial.println("SAFETY RESET SUCCESSFUL");
      }

      else {

        Serial.println("RESET DENIED");
        Serial.println("Release accelerator");
        Serial.println("Wait until vehicle stops");
        Serial.println("Restore safe sensor values");
      }
    }

    else {

      emergencyStop = true;
      shutdownLatched = true;

      pwmValue = 0;
      analogWrite(MOTOR_PWM, 0);

      Serial.println("EMERGENCY STOP ACTIVATED");
    }
  }
}

// Integrated safety controller
void evaluateSafety() {

  SafetyState previousState = safetyState;
  const char* previousFault = faultCode;

  effectiveSpeedLimit = maxSpeed;

  safetyState = SAFE_NORMAL;
  faultCode = "B000";
  faultMessage = "NO ACTIVE FAULT";

  if (emergencyStop) {

    safetyState = SHUTDOWN;
    faultCode = "S001";
    faultMessage = "EMERGENCY STOP";
  }

  else if (temperature >= 100) {

    safetyState = SHUTDOWN;
    faultCode = "T002";
    faultMessage = "CRITICAL OVERHEATING";
  }

  else if (battery <= 10) {

    safetyState = SHUTDOWN;
    faultCode = "B002";
    faultMessage = "CRITICAL BATTERY";
  }

  else if (shutdownLatched) {

    safetyState = SHUTDOWN;
    faultCode = "S002";
    faultMessage = "MANUAL RESET REQUIRED";
  }

  else if (temperature >= 80) {

    safetyState = DERATED;
    faultCode = "T001";
    faultMessage = "HIGH MOTOR TEMPERATURE";
  }

  else if (battery <= 20) {

    safetyState = DERATED;
    faultCode = "B001";
    faultMessage = "LOW BATTERY";
  }

  if (safetyState == SHUTDOWN) {

    shutdownLatched = true;
    effectiveSpeedLimit = 0;
  }

  else if (safetyState == DERATED) {

    effectiveSpeedLimit = min(maxSpeed, 40);
  }

  targetSpeed = map(throttle,
                    0, 100, 0, effectiveSpeedLimit);

  if (previousState != safetyState ||
      strcmp(previousFault, faultCode) != 0) {

    Serial.println("****************************");

    Serial.print("SAFETY EVENT: ");
    Serial.println(faultMessage);

    Serial.print("FAULT CODE: ");
    Serial.println(faultCode);

    Serial.println("****************************");
  }
}

// LED indicators
void updateIndicators() {

  digitalWrite(GREEN_LED,
               safetyState == SAFE_NORMAL);

  digitalWrite(YELLOW_LED,
               safetyState == DERATED);

  digitalWrite(RED_LED,
               safetyState == SHUTDOWN);
}

// Non-blocking buzzer
void handleBuzzer() {

  unsigned long now = millis();

  if (safetyState == SHUTDOWN) {

    if (now - lastBuzzerTime >= 500) {

      lastBuzzerTime = now;
      buzzerActive = !buzzerActive;

      if (buzzerActive) {
        tone(BUZZER, 1500);
      }

      else {
        noTone(BUZZER);
      }
    }
  }

  else {

    if (buzzerActive) {
      noTone(BUZZER);
      buzzerActive = false;
    }

    lastBuzzerTime = now;
  }
}

// Motor control
void controlMotor(float dt) {

  float effectiveAcceleration = acceleration;

  if (safetyState == DERATED) {

    effectiveAcceleration =
      min(acceleration, 5.0f);
  }

  if (actualSpeed < targetSpeed) {

    actualSpeed += effectiveAcceleration * dt;

    if (actualSpeed > targetSpeed) {
      actualSpeed = targetSpeed;
    }
  }

  else if (actualSpeed > targetSpeed) {

    actualSpeed -= deceleration * dt;

    if (actualSpeed < targetSpeed) {
      actualSpeed = targetSpeed;
    }
  }

  if (safetyState == SHUTDOWN) {

    pwmValue = 0;
  }

  else {

    pwmValue = (int)(actualSpeed * 255.0 / 180.0);
    pwmValue = constrain(pwmValue, 0, 255);
  }

  analogWrite(MOTOR_PWM, pwmValue);
}

// ====================================
// PHASE 8: OLED INSTRUMENT CLUSTER
// ====================================

// Centered OLED text
void centerText(const char* text,
                int y,
                int size) {

  display.setTextSize(size);

  int width = strlen(text) * 6 * size;
  int x = (128 - width) / 2;

  if (x < 0) x = 0;

  display.setCursor(x, y);
  display.print(text);
}

// Lightning bolt logo
void drawLogo() {

  display.fillTriangle(
    64, 0,
    53, 15,
    66, 15,
    SSD1306_WHITE
  );

  display.fillTriangle(
    61, 12,
    75, 12,
    60, 27,
    SSD1306_WHITE
  );
}

// Startup screen
void showStartupScreen() {

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);

  drawLogo();

  centerText("DRIVEHUB", 29, 2);
  centerText("Intelligence in Motion", 47, 1);

  display.drawRect(
    10, 57, 108, 6, SSD1306_WHITE
  );

  int progress = constrain(
    (int)((millis() - startupTime) * 104 / 2000),
    0, 104
  );

  display.fillRect(
    12, 59, progress, 2, SSD1306_WHITE
  );

  display.display();
}

// Battery icon
void drawBattery(int x, int y, int level) {

  display.drawRect(
    x, y, 32, 8, SSD1306_WHITE
  );

  display.fillRect(
    x + 32, y + 2, 2, 4, SSD1306_WHITE
  );

  int fillWidth = map(level, 0, 100, 0, 28);

  if (fillWidth > 0) {

    display.fillRect(
      x + 2, y + 2,
      fillWidth, 4,
      SSD1306_WHITE
    );
  }
}

// Normal driving dashboard
void showDrivingDashboard() {

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);

  // Header
  display.setCursor(0, 0);
  display.print("DRIVEHUB");

  int modeX = 128 - strlen(getModeName()) * 6;

  display.setCursor(modeX, 0);
  display.print(getModeName());

  display.drawFastHLine(
    0, 10, 128, SSD1306_WHITE
  );

  // Large speed display
  char speedText[5];

  snprintf(
    speedText,
    sizeof(speedText),
    "%03d",
    (int)actualSpeed
  );

  display.setTextSize(3);
  display.setCursor(0, 16);
  display.print(speedText);

  display.setTextSize(1);
  display.setCursor(15, 42);
  display.print("km/h");

  // Battery
  display.setCursor(76, 14);
  display.print("BAT ");
  display.print(battery);
  display.print("%");

  drawBattery(80, 23, battery);

  // Temperature
  display.setCursor(76, 34);
  display.print(temperature);
  display.print(" C");

  // Estimated range
  display.setCursor(76, 43);
  display.print(estimatedRange);
  display.print(" km");

  // Bottom status bar
  display.drawFastHLine(
    0, 53, 128, SSD1306_WHITE
  );

  display.setCursor(0, 56);

  if (safetyState == DERATED) {
    display.print("LIMIT 40");
  }

  else {
    display.print("NORMAL");
  }

  display.setCursor(98, 56);
  display.print(faultCode);

  display.display();
}

// Short fault description for OLED
const char* getShortFault() {

  if (strcmp(faultCode, "S001") == 0)
    return "EMERGENCY STOP";

  if (strcmp(faultCode, "T002") == 0)
    return "OVERHEATING";

  if (strcmp(faultCode, "B002") == 0)
    return "CRITICAL BATTERY";

  if (strcmp(faultCode, "S002") == 0)
    return "RESET REQUIRED";

  return "SAFETY FAULT";
}

// Critical fault dashboard
void showFaultDashboard() {

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);

  // Warning triangle
  display.drawTriangle(
    64, 0,
    55, 16,
    73, 16,
    SSD1306_WHITE
  );

  display.drawFastVLine(
    64, 5, 5, SSD1306_WHITE
  );

  display.drawPixel(
    64, 12, SSD1306_WHITE
  );

  centerText("SHUTDOWN", 19, 2);

  char faultLine[24];

  snprintf(
    faultLine,
    sizeof(faultLine),
    "%s %s",
    faultCode,
    getShortFault()
  );

  centerText(faultLine, 37, 1);
  centerText("MOTOR DISABLED", 46, 1);
  centerText("SAFE RESET REQUIRED", 56, 1);

  display.display();
}

// OLED screen manager
void updateOLED() {

  if (!oledReady) return;

  // Critical faults override startup
  if (safetyState == SHUTDOWN) {

    showFaultDashboard();
  }

  else if (millis() - startupTime < 2000) {

    showStartupScreen();
  }

  else {

    showDrivingDashboard();
  }
}

// Serial telemetry
void displayTelemetry() {

  Serial.println("============================");
  Serial.println("     DRIVEHUB TELEMETRY");
  Serial.println("============================");

  Serial.printf("Drive Mode   : %s\n", getModeName());
  Serial.printf("Safety State : %s\n", getSafetyState());

  Serial.printf("Speed Limit  : %d km/h\n", effectiveSpeedLimit);
  Serial.printf("Throttle     : %d %%\n", throttle);
  Serial.printf("Target Speed : %d km/h\n", targetSpeed);
  Serial.printf("Actual Speed : %.1f km/h\n", actualSpeed);

  Serial.printf("Battery      : %d %%\n", battery);
  Serial.printf("Battery State: %s\n", getBatteryStatus());
  Serial.printf("Est. Range   : %d km\n", estimatedRange);

  Serial.printf("Motor Temp   : %d C\n", temperature);
  Serial.printf("Motor PWM    : %d / 255\n", pwmValue);

  Serial.printf("Fault Code   : %s\n", faultCode);
  Serial.printf("Diagnosis    : %s\n", faultMessage);

  Serial.printf("E-STOP       : %s\n",
                emergencyStop ? "ACTIVE" : "INACTIVE");

  Serial.printf("Safety Latch : %s\n",
                shutdownLatched ? "LOCKED" : "UNLOCKED");

  Serial.println("============================");
}

// Setup
void setup() {

  Serial.begin(115200);
  analogReadResolution(12);

  pinMode(SPEED_PIN, INPUT);
  pinMode(BATTERY_PIN, INPUT);
  pinMode(TEMP_PIN, INPUT);

  pinMode(GREEN_LED, OUTPUT);
  pinMode(YELLOW_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(MOTOR_PWM, OUTPUT);

  pinMode(MODE_BUTTON, INPUT_PULLUP);
  pinMode(STOP_BUTTON, INPUT_PULLUP);

  analogWrite(MOTOR_PWM, 0);

  updateModeSettings();
  readSensors();
  evaluateSafety();
  updateIndicators();

  // Initialize OLED
  Wire.begin(OLED_SDA, OLED_SCL);

  oledReady = display.begin(
    SSD1306_SWITCHCAPVCC, 0x3C
  );

  if (oledReady) {

    display.clearDisplay();
    display.setTextWrap(false);

    Serial.println("OLED DISPLAY: ONLINE");
  }

  else {

    Serial.println("OLED INITIALIZATION FAILED");
  }

  startupTime = millis();
  lastUpdate = millis();

  Serial.println("============================");
  Serial.println("         DRIVEHUB");
  Serial.println("   Intelligence in Motion");
  Serial.println("============================");

  Serial.println("Vehicle Controller: ONLINE");
  Serial.println("Battery Management: ONLINE");
  Serial.println("Safety Controller: ONLINE");

  updateOLED();
}

// Main loop
void loop() {

  handleModeButton();
  handleStopButton();

  unsigned long now = millis();

  // Vehicle control: 100 ms
  if (now - lastUpdate >= 100) {

    float dt = (now - lastUpdate) / 1000.0;
    lastUpdate = now;

    readSensors();
    evaluateSafety();
    controlMotor(dt);
    updateIndicators();
  }

  handleBuzzer();

  // OLED refresh: 200 ms
  if (now - lastOLED >= 200) {

    lastOLED = now;
    updateOLED();
  }

  // Serial telemetry: 1000 ms
  if (now - lastDisplay >= 1000) {

    lastDisplay = now;
    displayTelemetry();
  }
}
