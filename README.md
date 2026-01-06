# TaskG

A modern, browser-based task manager with calendar views and progress tracking.

## Features

- 📅 **Day/Week/Month Views** - Navigate tasks across different time periods
- 💧 **Visual Progress** - Water-fill jars show daily completion rates
- ⏰ **Smart Backlog** - Pending tasks automatically appear in today's view
- 🚫 **Future Task Protection** - Can't complete tasks before their scheduled date
- 📊 **Analytics Dashboard** - Track completion rates and backlog trends
- 🌓 **Light/Dark Theme** - User-friendly color schemes
- 💾 **Browser Storage** - All data stored locally via IndexedDB
- 📤 **CSV Import/Export** - Backup and transfer your data

## Quick Start

### Docker (Recommended)

```bash
docker compose up --build
```
Open [http://localhost:3001](http://localhost:3001)

### Local Development

```bash
npm install
npm run dev
```

## Tech Stack

React • TypeScript • Vite • Tailwind CSS • Framer Motion • Recharts • IndexedDB

## Data Storage

All data is stored in your browser's IndexedDB. No server required.

- ✅ Works offline
- ✅ Data persists across sessions
- ⚠️ Clearing browser data will delete tasks
- 💡 Use CSV export for backups

---

Built with ❤️ by [Sanket Ghodake](https://github.com/sanket-ghodake)
