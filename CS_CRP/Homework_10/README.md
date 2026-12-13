# Smart Room Monitor — Homework 10

**Chosen project:** Project 2 — I2C Smart Room Monitor and Bus Collision Solver  
**Technology:** I2C only  
**Coding agent:** ChatGPT  
**Public Wokwi project:** https://wokwi.com/projects/483302697767553025

## What it does
The ESP32 shares one I2C bus across an SSD1306 OLED, MPU6050 motion sensor, DS1307 real-time clock, and I2C LCD1602. On boot, the program scans the bus and reports detected addresses. The MPU6050 AD0 setting selects address 0x69, avoiding the DS1307 at 0x68. The OLED shows live roll/pitch values and a rolling tilt graph, while the LCD shows the clock and date.

## Files
- plan.txt — project choice, I2C pin table, idea, and milestones.
- sketch.ino — firmware source; the current public Wokwi project is the authoritative runnable copy.
- libraries.txt — Arduino library dependencies used by the project.
- The live Wokwi project contains the authoritative circuit diagram and wiring.

## Required proof
Run the public Wokwi project and capture a screenshot showing the circuit and working Serial Monitor/OLED/LCD output. Add that genuine screenshot to the Homework 9 embedded page before submission.
