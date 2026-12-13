#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <RTClib.h>
#include <LiquidCrystal_I2C.h>
#include <math.h>

// Shared I2C bus pins and device addresses.
#define SDA_PIN 21
#define SCL_PIN 22
#define OLED_ADDRESS 0x3C
#define MPU_ADDRESS  0x69
#define LCD_ADDRESS  0x27

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
Adafruit_MPU6050 mpu;
RTC_DS1307 rtc;
LiquidCrystal_I2C lcd(LCD_ADDRESS, 16, 2);

float roll = 0;
float pitch = 0;
float graph[100];
int graphIndex = 0;
unsigned long lastUpdate = 0;

// Scan every standard 7-bit I2C address at startup.
void scanI2C() {
  Serial.println("\n--- I2C DEVICE SCANNER ---");
  for (byte address = 1; address < 127; address++) {
    Wire.beginTransmission(address);
    if (Wire.endTransmission() == 0) {
      Serial.print("Device found at 0x");
      Serial.println(address, HEX);
    }
  }
  Serial.println("--- SCAN COMPLETE ---\n");
}

// Draw live roll/pitch values and a rolling roll-angle graph.
void drawOLED() {
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);
  oled.setCursor(0, 0);
  oled.println("SMART ROOM MONITOR");
  oled.drawLine(0, 11, 127, 11, SSD1306_WHITE);

  oled.setCursor(0, 15);
  oled.print("Roll: ");
  oled.print(roll, 1);
  oled.println(" deg");

  oled.setCursor(0, 27);
  oled.print("Pitch: ");
  oled.print(pitch, 1);
  oled.println(" deg");

  oled.drawLine(0, 40, 127, 40, SSD1306_WHITE);
  oled.setCursor(0, 43);
  oled.println("Roll movement:");

  for (int i = 1; i < 100; i++) {
    int previous = (graphIndex + i - 1) % 100;
    int current = (graphIndex + i) % 100;
    int y1 = 60 - (int)(graph[previous] / 3.0);
    int y2 = 60 - (int)(graph[current] / 3.0);
    y1 = constrain(y1, 49, 63);
    y2 = constrain(y2, 49, 63);
    oled.drawLine(i - 1, y1, i, y2, SSD1306_WHITE);
  }
  oled.display();
}

// Display the DS1307 time and date on the I2C LCD.
void updateLCD() {
  DateTime now = rtc.now();

  lcd.setCursor(0, 0);
  lcd.print("Time ");
  if (now.hour() < 10) lcd.print("0");
  lcd.print(now.hour());
  lcd.print(":");
  if (now.minute() < 10) lcd.print("0");
  lcd.print(now.minute());
  lcd.print(":");
  if (now.second() < 10) lcd.print("0");
  lcd.print(now.second());
  lcd.print("  ");

  lcd.setCursor(0, 1);
  lcd.print("Date ");
  if (now.day() < 10) lcd.print("0");
  lcd.print(now.day());
  lcd.print("/");
  if (now.month() < 10) lcd.print("0");
  lcd.print(now.month());
  lcd.print("/");
  lcd.print(now.year());
}

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA_PIN, SCL_PIN);

  Serial.println("\nSMART ROOM MONITOR");
  Serial.println("Starting system...");
  scanI2C();

  if (!oled.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS)) {
    Serial.println("ERROR: OLED not detected!");
    while (true) delay(10);
  }

  oled.clearDisplay();
  oled.setTextSize(1);
  oled.setTextColor(SSD1306_WHITE);
  oled.setCursor(0, 20);
  oled.println("SMART ROOM");
  oled.println("MONITOR STARTING");
  oled.display();

  if (!mpu.begin(MPU_ADDRESS, &Wire)) {
    Serial.println("ERROR: MPU6050 not detected!");
    while (true) delay(10);
  }
  Serial.println("MPU6050 connected at 0x69");
  mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

  lcd.init();
  lcd.backlight();
  lcd.clear();

  if (!rtc.begin()) {
    Serial.println("ERROR: RTC not detected!");
    while (true) delay(10);
  }
  if (!rtc.isrunning()) {
    rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
  }

  for (int i = 0; i < 100; i++) graph[i] = 0;

  Serial.println("OLED connected at 0x3C");
  Serial.println("LCD connected at 0x27");
  Serial.println("DS1307 connected at 0x68");
  Serial.println("All systems initialized!");
  delay(1000);
}

void loop() {
  if (millis() - lastUpdate >= 500) {
    lastUpdate = millis();

    sensors_event_t accel;
    sensors_event_t gyro;
    sensors_event_t temp;
    mpu.getEvent(&accel, &gyro, &temp);

    roll = atan2(accel.acceleration.y,
                 accel.acceleration.z) * 180.0 / PI;
    pitch = atan2(-accel.acceleration.x,
                  sqrt(accel.acceleration.y * accel.acceleration.y +
                       accel.acceleration.z * accel.acceleration.z))
            * 180.0 / PI;

    graph[graphIndex] = roll;
    graphIndex = (graphIndex + 1) % 100;

    drawOLED();
    updateLCD();

    Serial.print("Roll: ");
    Serial.print(roll, 2);
    Serial.print(" | Pitch: ");
    Serial.print(pitch, 2);
    Serial.print(" | Temperature: ");
    Serial.print(temp.temperature, 1);
    Serial.println(" C");
  }
}
