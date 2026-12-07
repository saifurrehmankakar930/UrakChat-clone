# UrakChat

UrakChat is a modern AI chat workspace powered exclusively by the Google Gemini API (`@google/genai`), built with React, Vite, Tailwind CSS, Node.js, and Express.

## Architecture

- `/client` — React + Vite frontend (`components`, `pages`, `context`, `services`, `styles`, `types`, `utils`)
- `/server` — Express REST & SSE backend (`config`, `controllers`, `routes`, `services/geminiService.ts`, `middleware`, `storage`, `utils`)
- `/server.ts` — Unified entry point serving both `/api/*` endpoints and the Vite/production frontend on port `3000` (configurable via `PORT`)

## Features

- **Google Gemini Integration (`@google/genai`)**: Token-by-token Server-Sent Events (SSE) streaming, dynamic live model discovery (`/api/models` with capabilities and token limits), custom system instructions, request timeouts, and stream cancellation.
- **Conversation Management**: Auto-generated titles, search, date grouping, inline rename, edit-and-regenerate, regenerate, clear messages, delete, and export as Markdown (`.md`) or JSON (`.json`).
- **Document Context Uploads**: Upload `.pdf` and `.txt` files (up to 5 MB) to extract readable text in memory without persisting raw sensitive document bodies to disk.
- **Sanitized Markdown & Code**: GitHub-Flavored Markdown with Highlight.js syntax highlighting, XSS sanitization (`rehype-sanitize`), and one-click code block copy buttons.
- **Settings Dashboard (`/settings`)**: Dark, Light, and System themes, default Gemini model selector, custom system prompt, chat preferences, bulk data export, clear all conversations, and live API/storage status.
- **Storage**: Local atomic JSON storage (`./data/conversations.json`) by default, or MongoDB Atlas when `MONGODB_URI` is configured.

## Installation & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Required Google Gemini API key ([aistudio.google.com](https://aistudio.google.com))
   - `MONGODB_URI`: Optional MongoDB Atlas URI (leave empty to use local JSON file storage)
   - `CORS_ORIGIN`: Optional comma-separated allowed origins (e.g. `http://localhost:5173`)
   - `RATE_LIMIT_MAX`: Max AI/upload requests per minute per IP (default `30`)

3. **Start development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Build and run in production**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## REST API Endpoints

- `GET /api/health` — Backend, storage, and Gemini connection status
- `GET /api/models` — Live available Gemini models and capabilities
- `GET /api/conversations` — List all conversations
- `POST /api/conversations` — Create a new conversation
- `DELETE /api/conversations` — Clear all conversations
- `GET /api/conversations/:id` — Get conversation details
- `PATCH /api/conversations/:id` — Rename, edit messages, or clear a conversation
- `DELETE /api/conversations/:id` — Delete a conversation
- `POST /api/upload` — Extract text from uploaded `.pdf` or `.txt` files
- `POST /api/chat` — Stream Gemini responses via Server-Sent Events
