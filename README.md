# cf_ai_adventure_game

AI-powered interactive story game built on Cloudflare's edge platform. Players make choices (A/B/C) and Llama 3.3 70B generates the narrative. Game state persists across sessions using Durable Objects with SQLite.

## Architecture

Meets all Cloudflare AI assignment requirements:

1. **LLM**: Llama 3.3 70B Instruct via Workers AI
2. **Workflow/Coordination**: Cloudflare Workers + Durable Objects
3. **User Input**: Chat interface with choice buttons
4. **Memory/State**: SQLite database in Durable Objects

**Tech Stack:**
- Frontend: HTML/CSS/JS (embedded in Worker)
- Backend: TypeScript on Cloudflare Workers
- State: Durable Objects with SQLite
- AI: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`

## Quick Start

### Prerequisites
- Node.js 18+ ([Download](https://nodejs.org/))
- Cloudflare account ([Sign up](https://dash.cloudflare.com/sign-up/workers-and-pages))

### Installation

```bash
# Clone repository
git clone https://github.com/swczk/cf_ai_adventure_game.git
cd cf_ai_adventure_game

# Install dependencies
npm install

# Login to Cloudflare
npx wrangler login
```

### Run Locally

```bash
npm run dev
```

Open http://localhost:8787 in your browser.

### Deploy

```bash
npm run deploy
```

Your app will be live at `https://cf-ai-adventure-game.<your-subdomain>.workers.dev`

## How It Works

1. **Session Management**: Each player gets a unique session ID (stored in localStorage)
2. **Story Generation**: AI generates narrative based on player choices with context from last 3 segments
3. **Persistence**: All story events saved to SQLite in Durable Objects
4. **API Routes**:
   - `GET /api/start?session={id}` - Start/resume game
   - `POST /api/choice?session={id}` - Process choice (body: `{choice: "A"|"B"|"C"}`)
   - `GET /api/history?session={id}` - Get story history
   - `POST /api/reset?session={id}` - Clear history

## Project Structure

```
cf_ai_adventure_game/
├── src/
│   ├── index.ts          # Main Worker + Frontend
│   └── game-session.ts   # Durable Object + AI Logic
├── wrangler.jsonc        # Cloudflare configuration
├── package.json          # Dependencies
├── README.md             # This file
└── PROMPTS.md            # AI prompts used during development
```

## AI Configuration

```typescript
Model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
Temperature: 0.8        // Creative storytelling
Max Tokens: 400         // ~250 words per response
Context: Last 3-4 story segments
```

System prompt instructs AI to:
- Create engaging fantasy adventure narratives
- Provide exactly 3 choices labeled "Choice A:", "Choice B:", "Choice C:"
- Keep responses 150-250 words
- Maintain consistency with previous story events

## Troubleshooting

**"Durable Object not found"**
Deploy first: `npx wrangler deploy`

**"AI API Error: Unauthorized"**
Login: `npx wrangler login`

**Port 8787 already in use**
Kill process: `lsof -ti:8787 | xargs kill` (macOS/Linux)

**SQL errors**
Use `.one()` for single rows, `.toArray()` for multiple rows. See [Cloudflare SQL API docs](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).

## License

MIT
