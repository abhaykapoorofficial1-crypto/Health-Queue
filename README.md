# HealthQueue 🏥
### Know Your Turn. Reach at the Right Time.

HealthQueue is a hospital queue management and appointment tracking system designed to reduce unnecessary waiting time for patients and simplify queue management for hospital staff.

It brings online appointments and offline walk-in patients into one common queue and provides estimated waiting times that update as consultations are completed and queue conditions change.

## 🚨 Problem Statement

Patients visiting hospitals often face:
- Long and unpredictable waiting times.
- Uncertainty about when their turn will come.
- Difficulty tracking their appointment status.
- Unnecessary time spent waiting inside hospitals.

Hospital reception staff also need a simple way to manage online bookings, walk-in registrations and patient queues together.

## 💡 Our Solution

HealthQueue provides a simple digital platform where:

- Patients can book appointments online from home.
- Walk-in patients can be registered by hospital staff.
- Both online and offline patients enter a common queue.
- Patients can track their queue position and estimated waiting time.
- Hospital staff can manage the queue and update consultation statuses.

**Our goal:** Help patients know when to reach the hospital instead of waiting without information.

## ✨ Key Features

### 1. Online Appointment Booking
- Patients can book appointments remotely.
- The system generates a unique Booking ID and token.
- Patients can view their estimated waiting time and booking status.

### 2. Offline Walk-in Registration
- Reception staff can register patients who visit the hospital directly.
- The system generates a Booking ID and token.
- Walk-in patients are added to the same common queue.

### 3. Unified FIFO Queue
- Online bookings and walk-in registrations are managed together.
- Queue order follows registration time.
- Online check-in confirms physical arrival without creating a duplicate queue entry.

### 4. Dynamic Waiting Time Estimation
- Estimated waiting time changes as the queue progresses.
- Consultation duration is calculated from actual completed consultations.
- The average is calculated using the latest five completed consultations in the current shift, or fewer if five are not yet available.
- Patients can track their estimated waiting time.

*All waiting times are estimates and may change depending on actual consultation duration.*

### 5. Patient Tracking
Patients can use their Booking ID and registered mobile number to check their appointment information, including:
- Booking status.
- Token information.
- Patients ahead in the queue.
- Estimated waiting time.

### 6. Hospital Staff Dashboard
Hospital staff can:
- View and manage the common patient queue.
- Register walk-in patients.
- Confirm online patient check-ins.
- Start and complete consultations.
- Monitor queue progress and waiting time estimates.

## 🔄 How HealthQueue Works

1. A patient books an appointment online or visits the hospital directly.
2. The system generates a token and adds the patient to the common queue.
3. Online patients get their physical arrival confirmed at reception.
4. Hospital staff manage the queue and start consultations.
5. After a consultation is completed, the system updates the average consultation duration and recalculates waiting time estimates.
6. Patients can track their status without repeatedly asking reception staff.

## 🎯 Target Users

- Small and medium-sized private hospitals.
- Hospital reception and administrative staff.
- Patients who want better visibility into their waiting time.

## 🛠️ Technology

HealthQueue is developed using Lovable with GitHub integration for source code management.

For the exact frameworks, libraries, database and other dependencies, refer to the project source code and configuration files in this repository.

## 🚀 Live Demo

**Live Application:** https://care-token-clock.lovable.app

**GitHub Repository:** https://github.com/abhaykapoorofficial1-crypto/care-token-clock

## 📌 Current Prototype Scope

The current prototype focuses on:
- One hospital.
- One doctor.
- One common FIFO queue.
- Online appointment booking.
- Offline walk-in registration.
- Patient tracking.
- Staff-side queue management.
- Dynamic waiting time estimation.

This focused scope helps demonstrate the core workflow before expanding to more complex hospital operations.

## 🔮 Future Scope

Potential future improvements include:
- Support for multiple doctors and departments.
- Multi-hospital support.
- Improved real-time notifications.
- SMS and WhatsApp updates.
- Advanced hospital analytics.
- Integration with hospital management systems.

## 🌟 Our Vision

We want to make hospital visits more predictable and convenient by giving patients better information about their turn and helping hospitals manage their queues more efficiently.

**HealthQueue — Less Uncertainty. Better Waiting.**
