# 🗳️ Distributed Voting System

A **microservices-based Distributed Voting System** built using **Node.js, Express.js, React, MongoDB, and Docker**. This project demonstrates the design and implementation of a distributed application with secure authentication, role-based access control, fault tolerance, and containerized deployment.

> **Note:** This repository is my personal version of a university Distributed Systems group project. It is maintained independently for learning and portfolio purposes, and includes documentation improvements, project organization, and ongoing enhancements.

---

# 📖 Project Overview

The Distributed Voting System enables secure online elections by separating functionality into independent microservices. Each service has a dedicated responsibility, making the system easier to maintain, scale, and recover from failures.

The application supports:

* Secure user registration and authentication
* Role-based access for administrators and voters
* Election and candidate management
* Secure voting with one vote per user
* Automatic failover between primary and backup voting services
* Containerized deployment using Docker

---

# 🏗️ System Architecture

The application consists of the following services:

## Frontend (React)

* User authentication
* Voting interface
* Election result display
* Admin dashboard

## Authentication Service

* User and administrator registration
* JWT-based authentication
* Password hashing using bcrypt

## Voting Service

* Processes user votes
* Validates voting requests
* Stores vote records

A backup voting service is included to improve availability during service failures.

## Watchdog Service

* Continuously monitors the primary voting service
* Redirects requests to the backup service when necessary

## Result Service

* Calculates election results
* Retrieves vote statistics

## Database

MongoDB is used to store:

* Users
* Elections
* Candidates
* Votes

---

# 🔄 How Failover Works

The Watchdog Service is what makes the system fault-tolerant rather than just "microservices for the sake of it." At a high level:

1. **Health checks** — The Watchdog polls the primary Voting Service's health endpoint on a fixed interval.
2. **Failure detection** — If the primary fails to respond (or returns an error) for a set number of consecutive checks, it's marked unhealthy.
3. **Traffic rerouting** — Once marked unhealthy, the Watchdog redirects incoming voting requests to the backup Voting Service instead.
4. **Recovery** — When the primary starts responding normally again, traffic is routed back to it.

> *TODO: Fill in your actual polling interval, failure threshold, and recovery behavior here (e.g. "polls every 5s via `GET /health`, fails over after 3 consecutive misses").* This is the most distinctive part of the project from a systems-design standpoint, so it's worth being specific rather than leaving it high-level.

---

# 🔐 Security Features

* JWT Authentication
* Password hashing using bcrypt
* Role-based authorization
* Protected administrator registration
* One vote per user per election

---

# 🛠️ Technologies Used

### Frontend

* React.js

### Backend

* Node.js
* Express.js

### Database

* MongoDB

### Authentication

* JSON Web Tokens (JWT)
* bcrypt

### DevOps

* Docker
* Docker Compose

### Communication

* REST APIs

---

# 🚀 Getting Started

## Prerequisites

* Node.js
* Docker
* Docker Compose
* Git

---

## Clone the Repository

```bash
git clone https://github.com/Hiruni-21/Distributed-Voting-System.git
cd Distributed-Voting-System
```

---

## Run with Docker

```bash
docker compose up --build
```

This starts all required services, including:

* Frontend
* Authentication Service
* Primary Voting Service
* Backup Voting Service
* Result Service
* Watchdog Service
* MongoDB

---

# 🌐 Service URLs

| Service                 | URL                    |
| ----------------------- | ----------------------- |
| Frontend                | http://localhost:3000   |
| Authentication Service  | http://localhost:4000   |
| Voting Service          | http://localhost:5000   |
| Watchdog Service        | http://localhost:7000   |

---

# 📂 Project Structure

```
Distributed-Voting-System
│
├── frontend
├── auth-service
├── voting-service-primary
├── voting-service-backup
├── result-service
├── watchdog-service
├── docker-compose.yml
└── README.md
```

---

# 📈 Future Improvements

* HTTPS support
* Rate limiting
* Audit logging
* Automated testing
* Cloud deployment (AWS/Azure)
* Monitoring and logging dashboards

---

# 👩‍💻 Repository Information

This repository is maintained by **Hiruni Wedage** as a personal, independently developed version of a university Distributed Systems group project, intended for learning, experimentation, and portfolio purposes.

---

# 📄 License

This project is an academic/portfolio project and is not licensed for reuse. If you'd like to make it reusable by others, consider adding an [MIT License](https://choosealicense.com/licenses/mit/) instead.