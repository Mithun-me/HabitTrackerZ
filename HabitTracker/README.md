# 🎯 Habit Tracker API

A simple Node.js REST API for tracking daily habits. Built with **zero dependencies** using only Node.js built-in modules.

## 📁 Project Structure

```
HabitTracker/
├── src/
│   ├── index.js              # Entry point & server setup
│   ├── routes/
│   │   └── habitRoutes.js    # Habit API route handlers
│   └── utils/
│       └── helpers.js         # Utility functions
├── tests/
│   └── habits.test.js         # API tests
├── package.json
├── .gitignore
└── README.md
```

## 🚀 Getting Started

```bash
# Start the server
npm start

# Start in dev mode (auto-restart on changes)
npm run dev
```

## 📋 API Endpoints

| Method | Endpoint           | Description        |
|--------|--------------------|--------------------|
| GET    | `/api/habits`      | List all habits    |
| POST   | `/api/habits`      | Create a new habit |
| DELETE | `/api/habits/:id`  | Delete a habit     |

## 🧪 Running Tests

```bash
# Start the server first, then in another terminal:
npm test
```
