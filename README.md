# Bracket Builder

A React web app that displays NCAA championship brackets in an interactive, visually appealing format.

![React](https://img.shields.io/badge/React-19-blue) ![Vite](https://img.shields.io/badge/Vite-8-purple)

## Features

- **Multiple sports** — Men's Basketball, Women's Basketball, Football
- **All divisions** — D1 / D2 / D3 for basketball, FBS / FCS for football
- **Year selector** — Browse brackets from 2020–2026 (basketball) or 2025 (football)
- **Adaptive layouts** — Automatically detects bracket structure and renders the appropriate layout:
  - 4-region quadrant view (D1 basketball)
  - Flat bracket with left/right halves (football, D2/D3 basketball)
- **Bye handling** — Teams with first-round byes display correctly with proper bracket spacing
- **Dark theme** with region-colored accents and team logos

## Prerequisites

This app requires the [NCAA API](https://github.com/henrygd/ncaa-api?tab=readme-ov-file) running locally to fetch bracket data.

### Start the API

```bash
# Clone and run the NCAA API on port 3000
git clone https://github.com/henrygd/ncaa-api.git
cd ncaa-api
# Follow the setup instructions in the repo's README
```

The API must be available at `http://localhost:3000`. The Vite dev server proxies all `/brackets/*` requests there automatically.

## Getting Started

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## API Endpoints

The app fetches bracket data from the NCAA API at:

```
GET /brackets/{sport}/{division}/{year}
```

Examples:
- `/brackets/basketball-men/d1/2026`
- `/brackets/basketball-women/d2/2025`
- `/brackets/football/fbs/2025`

A bundled example response (`example_api_response.json`) is used as a fallback for Men's Basketball D1 2026 when the API is unavailable.

## Tech Stack

- [React 19](https://react.dev/) — UI framework
- [Vite 8](https://vite.dev/) — Build tool and dev server
- [NCAA API](https://github.com/henrygd/ncaa-api?tab=readme-ov-file) — Bracket data source
