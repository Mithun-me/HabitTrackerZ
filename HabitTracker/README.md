# HabitFlow (Node.js Habit Tracker)

A full-featured habit tracking API and static web app built with Node.js core modules.

## Features

- Habit CRUD with streaks, completion history, reminders, notes, analytics, templates, import/export, and gamification
- Authentication and profile APIs
- Notifications APIs
- Weekly email settings, preview, and test report APIs
- Collaborative group APIs (overview, activity, groups, leaderboard, shared habits)
- AI helper APIs (suggestions, category detection, recommendations, trending, analysis)
- Static frontend served from the public folder

## Project Structure

```text
HabitTracker/
├── data/
│   ├── habits.json
│   ├── users.json
│   ├── notifications.json
│   ├── emailSettings.json
│   └── collaborative.json
├── public/
│   ├── index.html
│   ├── app.js
│   ├── ai-ui.js
│   ├── styles.css
│   ├── manifest.json
│   └── sw.js
├── src/
│   ├── index.js
│   ├── routes/
│   │   └── habitRoutes.js
│   └── utils/
│       ├── aiEngine.js
│       ├── authMiddleware.js
│       ├── collaborative.js
│       ├── db.js
│       ├── emailService.js
│       ├── gamification.js
│       ├── helpers.js
│       └── streaksComparison.js
├── tests/
│   └── habits.test.js
├── package.json
├── package-lock.json
└── render.yaml
```

## Requirements

- Node.js 18+ (or newer)
- npm

## Run Locally

```bash
npm install
npm run start
```

Server starts on:
- App: http://localhost:3000
- Main API group: http://localhost:3000/api/habits

## Scripts

```bash
npm run start   # Start server
npm run dev     # Start with watch mode
npm run test    # Run node:test suite
```

## API Overview

### Habits

- GET /api/habits
- GET /api/habits/templates
- GET /api/habits/export
- POST /api/habits/import
- POST /api/habits/reorder
- GET /api/habits/gamification
- GET /api/habits/analytics
- GET /api/habits/:id
- POST /api/habits/:id/notes
- DELETE /api/habits/:id/notes/:noteId
- POST /api/habits
- PATCH /api/habits/:id/toggle
- PUT /api/habits/:id
- DELETE /api/habits/:id

### Auth

- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- PUT /api/auth/profile

### Email

- GET /api/email/settings
- PUT /api/email/settings
- GET /api/email/preview
- POST /api/email/test

### Streaks

- GET /api/streaks/comparison

### Notifications

- GET /api/notifications
- GET /api/notifications/unread-count
- PATCH /api/notifications/:id/read
- POST /api/notifications/mark-all-read

### Collaboration

- GET /api/collab/overview
- GET /api/collab/activity?groupId=<id>
- POST /api/collab/groups
- POST /api/collab/groups/join
- Additional group endpoints are available under /api/collab/groups/*

### AI

- GET /api/ai/suggestions?q=<text>&limit=<n>
- GET /api/ai/detect-category?name=<habit>
- GET /api/ai/recommendations
- GET /api/ai/trending
- POST /api/ai/analyze

## Tests

The current test file targets habit routes at http://localhost:3000.

```bash
# terminal 1
npm run start

# terminal 2
npm run test
```

## Deploy to Render

This project includes a Render Blueprint file: render.yaml.

1. Push this folder to GitHub.
2. In Render, select New +, then Blueprint.
3. Connect your repository.
4. Render reads render.yaml and deploys automatically.

Notes:
- The server already uses process.env.PORT.
- Data is persisted in local JSON files under data/, which is ephemeral on many free cloud instances.
- render.yaml has Render generate a `JWT_SECRET` for the service.

## Configuration and data

- `JWT_SECRET` signs login tokens. Set it in the environment (Render generates one from render.yaml). Without it, the
  server makes a random secret for each run, so everyone is signed out when it restarts.
- The files in `data/` hold real users (emails, password hashes), habits, notifications and settings. The app creates
  them on first run, and `.gitignore` keeps them out of git: never commit them.
