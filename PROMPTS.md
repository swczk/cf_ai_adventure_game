# AI Prompts Documentation

This document contains all prompts used with Claude Code to develop this project, as required by the Cloudflare AI assignment.

---

## Prompt 1: Initial Project Setup

```
I need to build a Cloudflare AI project for an assignment. Requirements:
- Use Llama 3.3 on Workers AI for LLM
- Durable Objects or Workflows for coordination
- Chat or voice interface for user input
- State management

I want to make an interactive story game where players make choices (A/B/C)
and AI generates the next part of the story. The game should remember the
story across sessions.

Can you help me set this up using TypeScript, Cloudflare Workers, and
Durable Objects with SQLite?
```

---

## Prompt 2: Project Structure

```
Create the basic project structure:
- wrangler.jsonc with Workers AI and Durable Objects configured
- package.json with necessary dependencies
- TypeScript configuration
- Two main files: index.ts (worker) and game-session.ts (durable object)

The repository needs to be named cf_ai_adventure_game (required prefix).
```

---

## Prompt 3: Durable Object Implementation

```
Implement the GameSession Durable Object in game-session.ts:

Create a class that:
- Uses SQLite to store story events (id, choice, story_text, timestamp)
- Has a startGame() method that generates an opening story using Llama 3.3
- Has a processChoice(choice) method that takes A/B/C and generates next story
- Has getHistory() to retrieve all story events
- Has resetGame() to clear the database

For AI calls:
- Use @cf/meta/llama-3.3-70b-instruct-fp8-fast model
- Temperature 0.8 for creative stories
- Max tokens 400
- Include last 3 story segments for context

The AI prompt should ask it to be a fantasy adventure storyteller that
always provides exactly 3 choices labeled "Choice A:", "Choice B:", "Choice C:"
and keeps responses between 150-250 words.
```

---

## Prompt 4: Worker and API Routes

```
Implement the main Worker in index.ts:

Handle these routes:
- GET / - Serve the frontend HTML
- GET /api/start?session={id} - Start new game or resume existing
- POST /api/choice?session={id} - Process player choice
- GET /api/history?session={id} - Get story history
- POST /api/reset?session={id} - Reset game

Generate a session ID using crypto.randomUUID() if not provided.
Route all API calls to the appropriate Durable Object instance.
Add CORS headers to all responses.
```

---

## Prompt 5: Frontend Interface

```
Create a simple, beautiful frontend embedded in index.ts:

Design:
- Orange gradient background (#667eea to #764ba2)
- White card with rounded corners for game container
- Story display area with nice formatting
- Three gradient buttons for choices A, B, C
- Loading spinner while AI generates story
- "View History" button that opens a modal
- "Start New Adventure" button with confirmation

Features:
- Store session ID in localStorage
- Show loading state during AI generation
- Display errors with retry button
- Smooth animations and transitions
- Mobile responsive
```

---

## Prompt 6: Error Handling

```
Add proper error handling throughout:
- Try-catch blocks around all AI calls
- Validate that choice is A, B, or C
- Handle SQLite errors gracefully
- Show user-friendly error messages in the UI
- Add retry functionality when things fail
```

---

## Prompt 7: Documentation

```
Create a clear README.md with:

1. Project description - what it does
2. Architecture - explain the 4 required components (LLM, Workers, Input, State)
3. How to install and run locally
4. How to deploy to Cloudflare
5. Brief API documentation

Keep it concise and practical. Focus on getting someone up and running quickly.
```

---

## Prompt 8: Testing and Fixes

```
Help me test the application locally with wrangler dev.

Fix any issues with:
- Durable Objects SQL API (use .one() and .toArray(), not array indexing)
- CORS headers
- Session management
- AI response parsing
```

---

## Implementation Notes

**Technologies used:**
- Cloudflare Workers (TypeScript)
- Durable Objects with SQLite
- Workers AI (Llama 3.3 70B)
- Vanilla JavaScript (frontend)

**Key files created:**
- `src/index.ts` - Main Worker + Frontend HTML/CSS/JS
- `src/game-session.ts` - Durable Object + Game Logic + AI Integration
- `wrangler.jsonc` - Cloudflare configuration
- `package.json` - Dependencies (wrangler, typescript, @cloudflare/workers-types)
- `README.md` - Documentation
- `PROMPTS.md` - This file

**AI Configuration:**
- Model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- Temperature: 0.8
- Max Tokens: 400
- Top P: 0.9
- Presence Penalty: 0.2
- Frequency Penalty: 0.2
- Context: Last 3-4 story segments
