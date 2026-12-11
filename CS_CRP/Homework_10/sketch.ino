/*
  Servo Studio — Homework 10
  Technology: PWM only
  Four eased servo joints + synchronized RGB mood lighting.
*/
#include <ESP32Servo.h>

const uint8_t SERVO_PINS[4] = {18, 19, 21, 22};
const uint8_t RGB_PINS[3] = {25, 26, 33};
const int SERVO_MIN_ANGLE = 10;
const int SERVO_MAX_ANGLE = 170;
const int STEP_DELAY_MS = 18;
const int STEPS = 45;

Servo joints[4];
int currentAngles[4] = {90, 90, 90, 90};
uint8_t currentMood[3] = {30, 180, 90};

struct Pose { int angle[4]; uint8_t colour[3]; const char* label; };
const Pose homePose = {{90, 90, 90, 90}, {30, 180, 90}, "HOME"};
const Pose pickPose = {{55, 120, 145, 65}, {255, 90, 20}, "PICK"};
const Pose carryPose = {{115, 80, 105, 120}, {40, 120, 255}, "CARRY"};
const Pose placePose = {{135, 115, 55, 80}, {40, 220, 100}, "PLACE"};
const Pose wavePose = {{90, 70, 115, 45}, {180, 40, 255}, "WAVE"};
const Pose danceA = {{45, 135, 70, 150}, {255, 30, 100}, "DANCE A"};
const Pose danceB = {{135, 65, 145, 35}, {30, 180, 255}, "DANCE B"};

int clampAngle(int angle) { return constrain(angle, SERVO_MIN_ANGLE, SERVO_MAX_ANGLE); }

// Smoothstep easing slows each joint at the start and end of a movement.
float easeInOut(float t) { return t * t * (3.0f - 2.0f * t); }

void setMood(const uint8_t colour[3]) {
  for (int channel = 0; channel < 3; channel++) {
    currentMood[channel] = colour[channel];
    analogWrite(RGB_PINS[channel], currentMood[channel]);
  }
}

void moveToPose(const Pose& pose) {
  int start[4], target[4];
  uint8_t startMood[3];
  for (int channel = 0; channel < 3; channel++) startMood[channel] = currentMood[channel];
  Serial.print("Routine step: "); Serial.println(pose.label);
  for (int joint = 0; joint < 4; joint++) {
    start[joint] = currentAngles[joint];
    target[joint] = clampAngle(pose.angle[joint]);
  }
  // All four joints receive coordinated PWM updates on each eased step.
  for (int step = 0; step <= STEPS; step++) {
    float t = (float)step / (float)STEPS;
    float eased = easeInOut(t);
    for (int joint = 0; joint < 4; joint++) {
      int angle = (int)round(start[joint] + (target[joint] - start[joint]) * eased);
      joints[joint].write(angle);
    }
    uint8_t blendedMood[3];
    for (int channel = 0; channel < 3; channel++) {
      blendedMood[channel] = (uint8_t)round(startMood[channel] +
          (pose.colour[channel] - startMood[channel]) * eased);
    }
    setMood(blendedMood);
    delay(STEP_DELAY_MS);
  }
  for (int joint = 0; joint < 4; joint++) currentAngles[joint] = target[joint];
  Serial.print("Angles [base, shoulder, elbow, wrist]: ");
  for (int joint = 0; joint < 4; joint++) {
    Serial.print(currentAngles[joint]);
    if (joint < 3) Serial.print(", ");
  }
  Serial.println(" degrees");
}

void runPickAndPlace() {
  Serial.println("\n=== PICK AND PLACE ===");
  moveToPose(homePose); moveToPose(pickPose); moveToPose(carryPose);
  moveToPose(placePose); moveToPose(homePose);
}
void runWave() {
  Serial.println("\n=== WRIST WAVE ===");
  moveToPose(wavePose);
  const Pose waveLeft = {{90, 70, 115, 25}, {40, 210, 255}, "WAVE LEFT"};
  const Pose waveRight = {{90, 70, 115, 155}, {255, 80, 40}, "WAVE RIGHT"};
  moveToPose(waveLeft); moveToPose(waveRight); moveToPose(waveLeft); moveToPose(homePose);
}
void runDance() {
  Serial.println("\n=== FOUR-JOINT DANCE ===");
  moveToPose(danceA); moveToPose(danceB); moveToPose(danceA);
  moveToPose(danceB); moveToPose(homePose);
}

void setup() {
  Serial.begin(115200);
  Serial.println("\nSERVO STUDIO — PWM ROBOTIC ARM");
  Serial.println("Technology: PWM only | 4 servo joints + RGB mood LED");
  ESP32PWM::allocateTimer(0); ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2); ESP32PWM::allocateTimer(3);
  for (int joint = 0; joint < 4; joint++) {
    joints[joint].setPeriodHertz(50);
    joints[joint].attach(SERVO_PINS[joint], 500, 2400);
    joints[joint].write(currentAngles[joint]);
  }
  for (int channel = 0; channel < 3; channel++) {
    pinMode(RGB_PINS[channel], OUTPUT);
    analogWrite(RGB_PINS[channel], 0);
  }
  setMood(homePose.colour);
  delay(700);
  Serial.println("All joints centered. Starting choreography.");
}
void loop() {
  runPickAndPlace(); runWave(); runDance();
  Serial.println("\nCycle complete — repeating in 1 second.\n");
  delay(1000);
}
