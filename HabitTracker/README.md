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

## 🌐 Deploy to Render

1. Push this `HabitTracker` folder to a GitHub repository.
2. In Render, choose **New +** → **Blueprint**.
3. Connect your repository and select this project.
4. Render will detect `render.yaml` and use:
	- Build command: `npm install`
	- Start command: `npm run start`
5. After deploy, open the generated public URL.

### Notes

- The app already uses `process.env.PORT`, so it works on Render without code changes.
- Data is currently stored in local JSON files under `data/`; on free cloud instances this storage is ephemeral.
