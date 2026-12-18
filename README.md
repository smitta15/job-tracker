# 🚀 Job Tracker – Smart Job Search & Application Management

A full-stack job tracking platform designed to simplify job searching and application management. It fetches real job opportunities from multiple job providers, helps users discover relevant opportunities, and keeps their job application journey organized in one place.

## ✨ Overview

Searching for jobs across multiple platforms and keeping track of applications can be challenging.

**Job Tracker** brings job discovery and application management together in one application. It integrates external job APIs to fetch real job listings, supports job preference matching, and provides tools to organize and monitor applications throughout the recruitment process.

## 🌟 Key Features

### 🔍 1. Real-Time Job Discovery
- Fetch job opportunities from multiple job providers.
- Integrated with Adzuna and Remotive APIs.
- Search jobs using keywords and location.
- Discover opportunities across different job categories.
- Avoid duplicate job listings.

### 🎯 2. Job Preference Matching
- Match job opportunities against user preferences.
- Identify relevant skills and job requirements.
- Help users discover opportunities aligned with their interests.

### 📋 3. Job Application Tracking
- Organize saved job opportunities.
- Track application statuses.
- Maintain application notes and important dates.
- Monitor application status history.
- Keep job application activities organized.

### 📄 4. Resume Studio
- Generate and manage resumes.
- Choose from available resume templates.
- Tailor resumes to specific job opportunities.

### 🔄 5. Automated Job Synchronization
- Automatically synchronize job listings.
- Scheduled job fetching.
- Provider-specific refresh management.
- Update existing listings while handling duplicates.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB |
| Job APIs | Adzuna API, Remotive API |
| Development Tools | Git, GitHub, VS Code |

## 🏗️ Project Architecture

The application follows a full-stack architecture.

```text
                JOB TRACKER
                     |
          +----------+----------+
          |                     |
       Frontend              Backend
          |                     |
    React + Vite          Node.js + Express
                                |
                    +-----------+-----------+
                    |           |           |
                 MongoDB     Adzuna     Remotive
                    |
             Job Persistence
                    |
          Application Management
```

## 📁 Project Structure

```text
job-tracker/
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── src/
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

*The structure above illustrates the main application components.*

## ⚙️ Installation & Setup

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/smitta15/job-tracker.git
```

Navigate into the project:

```bash
cd job-tracker
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create your environment configuration using `.env.example` as a reference.

Configure the required environment variables, including:

- MongoDB connection string
- Adzuna API credentials
- Authentication configuration
- Other API credentials used by the application

**Important:** Never commit your actual `.env` file or API keys to GitHub.

Start the backend:

```bash
npm run dev
```

The backend runs on port `4000`.

Health check:

```text
http://localhost:4000/api/health
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend using the development script defined in its `package.json`.

## 🔌 Job Data Providers

### Adzuna API
Provides job listings based on search keywords and geographical location.

### Remotive API
Provides remote job opportunities through its public API.

The application manages provider refresh intervals to avoid unnecessary API requests.

## 🔐 Environment Variables

The application uses environment variables to manage configuration and sensitive credentials.

Refer to:

```text
backend/.env.example
```

Configure your own credentials locally.

Never publish API keys, database passwords, JWT secrets, or other sensitive information.

## 🚀 Future Enhancements

- Advanced job recommendation and matching.
- Improved resume customization.
- More job provider integrations.
- Enhanced application analytics.
- Smarter job search and filtering.
- Improved application progress visualization.

## 🎯 Project Goal

The goal of Job Tracker is to make job searching and application management more organized, efficient, and accessible through a centralized platform.

Instead of manually searching multiple platforms and maintaining separate application records, users can discover opportunities and manage their job search journey in one place.

## 👩‍💻 Developer

**Mitta Sujana**

GitHub: [@smitta15](https://github.com/smitta15)

---

⭐ If you find this project interesting, consider giving it a star!
