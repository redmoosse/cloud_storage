# CloudStorage

A web application for storing, organizing, and sharing files with server-side encryption. Built with a Node.js backend (Express + Prisma + PostgreSQL + Redis) and a React frontend (Vite + Tailwind CSS).

## Key Features

- User registration and login (email + password or Google OAuth), email verification, and password reset.
- File uploads with server-side encryption (AES-256-CBC), folder creation, renaming, and moving.
- In-browser preview for images, videos, audio, PDFs, and text files.
- Sharing files and folders with contacts, by email, or via public links.
- Bulk file downloads as a single ZIP archive.

---

## Getting Started

### Option 1: Using Docker (Recommended)

1. Create a `.env` file in the `project/` directory from the provided template:
   ```bash
   cp project/.env.example project/.env
   ```
   Edit `project/.env` and fill in your values (at minimum `JWT_SECRET`, a 32-character `ENCRYPTION_KEY`, and `EMAIL_USER` / `EMAIL_PASS` if email verification is enabled).

2. Start all services (backend, frontend, PostgreSQL, and Redis) from the project root:
   ```bash
   docker compose up --build
   ```

3. Once running, the application will be available at:
   - **Frontend:** http://localhost:5173
   - **Backend API:** http://localhost:5005

---

### Option 2: Running Locally Without Docker

Make sure you have **Node.js** (v18+), **PostgreSQL**, and **Redis** installed.

1. **Set up the backend:**
   ```bash
   cd project
   cp .env.example .env
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

2. **Set up the frontend** (in a separate terminal):
   ```bash
   cd front-proj/frontend
   npm install
   npm run dev
   ```
