import { DurableObject } from "cloudflare:workers";

export interface Env {
  AI: Ai;
}

interface StoryEvent {
  id: number;
  choice: string;
  story_text: string;
  timestamp: number;
}

interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * GameSession Durable Object manages the state of a single game session.
 * Each session has its own SQLite database storing the story progression.
 */
export class GameSession extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  /**
   * Handle HTTP requests to this Durable Object
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Enable CORS for frontend communication
    if (request.method === "OPTIONS") {
      return this.handleCORS();
    }

    try {
      if (url.pathname === "/start") {
        return await this.startGame();
      } else if (url.pathname === "/choice" && request.method === "POST") {
        const { choice } = await request.json<{ choice: string }>();
        return await this.processChoice(choice);
      } else if (url.pathname === "/history") {
        return await this.getHistory();
      } else if (url.pathname === "/reset" && request.method === "POST") {
        return await this.resetGame();
      }

      return new Response("Not found", { status: 404 });
    } catch (error) {
      console.error("Error handling request:", error);
      return new Response(
        JSON.stringify({
          error: "An error occurred processing your request",
          details: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  }

  /**
   * Handle CORS preflight requests
   */
  private handleCORS(): Response {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  /**
   * Initialize database and start a new game
   */
  async startGame(): Promise<Response> {
    // Initialize database schema if it doesn't exist
    await this.initializeDatabase();

    // Check if game already started
    const result = await this.ctx.storage.sql.exec(
      "SELECT COUNT(*) as count FROM story_events"
    ).one();
    const count = result.count as number;

    if (count > 0) {
      // Game already started, return the last event
      const lastEvent = await this.ctx.storage.sql.exec(
        "SELECT * FROM story_events ORDER BY timestamp DESC LIMIT 1"
      ).one();

      return new Response(
        JSON.stringify({
          story: lastEvent.story_text,
          resumed: true,
        }),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    // Generate opening story with AI
    const systemPrompt = `You are a creative storyteller for an interactive fantasy adventure game. Your role is to:
1. Create engaging, immersive narratives with vivid descriptions
2. Present exactly 3 choices labeled as "Choice A:", "Choice B:", and "Choice C:" at the end of each segment
3. Make each choice meaningful and lead to different story paths
4. Keep responses between 150-250 words
5. Maintain consistency with previous story events

Create an exciting opening for a fantasy adventure that hooks the player immediately.`;

    try {
      const opening = await this.callAI(systemPrompt, "Start the adventure!");

      // Save opening to database
      await this.ctx.storage.sql.exec(
        "INSERT INTO story_events (choice, story_text, timestamp) VALUES (?, ?, ?)",
        "START",
        opening,
        Date.now()
      );

      return new Response(
        JSON.stringify({
          story: opening,
          resumed: false,
        }),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    } catch (error) {
      console.error("Error generating opening story:", error);
      throw error;
    }
  }

  /**
   * Process a user's choice and generate the next story segment
   */
  async processChoice(choice: string): Promise<Response> {
    if (!choice || !["A", "B", "C"].includes(choice.toUpperCase())) {
      return new Response(
        JSON.stringify({ error: "Invalid choice. Please select A, B, or C." }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    await this.initializeDatabase();

    // Get recent history for context (last 3 events for performance)
    const history = await this.ctx.storage.sql.exec(
      "SELECT * FROM story_events ORDER BY timestamp DESC LIMIT 3"
    ).toArray();

    // Build context for AI
    const systemPrompt = `You are continuing an interactive fantasy adventure story. Review the recent story progression and continue the narrative based on the player's choice. Remember to:
1. Stay consistent with established story elements
2. Make the story engaging and immersive
3. Provide exactly 3 new choices labeled as "Choice A:", "Choice B:", and "Choice C:"
4. Keep responses between 150-250 words
5. Make each choice feel meaningful and distinct`;

    // Build conversation history
    const conversationHistory: AIMessage[] = [];

    // Add history in chronological order
    const rows = history.reverse();
    for (const row of rows) {
      conversationHistory.push({
        role: "assistant",
        content: row.story_text, // Access by property name
      });
    }

    // Add user's choice
    const choiceText = `I choose: ${choice.toUpperCase()}`;
    conversationHistory.push({
      role: "user",
      content: choiceText,
    });

    try {
      // Generate continuation
      const continuation = await this.callAI(
        systemPrompt,
        choiceText,
        conversationHistory
      );

      // Save to history
      await this.ctx.storage.sql.exec(
        "INSERT INTO story_events (choice, story_text, timestamp) VALUES (?, ?, ?)",
        choice.toUpperCase(),
        continuation,
        Date.now()
      );

      return new Response(
        JSON.stringify({
          story: continuation,
          choice: choice.toUpperCase(),
        }),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    } catch (error) {
      console.error("Error processing choice:", error);
      throw error;
    }
  }

  /**
   * Get the full story history
   */
  async getHistory(): Promise<Response> {
    await this.initializeDatabase();

    const history = await this.ctx.storage.sql.exec(
      "SELECT * FROM story_events ORDER BY timestamp"
    ).toArray();

    const events: StoryEvent[] = history.map((row) => ({
      id: row.id,
      choice: row.choice,
      story_text: row.story_text,
      timestamp: row.timestamp,
    }));

    return new Response(JSON.stringify({ events }), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  /**
   * Reset the game by clearing all story events
   */
  async resetGame(): Promise<Response> {
    await this.initializeDatabase();

    await this.ctx.storage.sql.exec("DELETE FROM story_events");

    return new Response(
      JSON.stringify({ message: "Game reset successfully" }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }

  /**
   * Initialize the SQLite database schema
   */
  private async initializeDatabase(): Promise<void> {
    await this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS story_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        choice TEXT NOT NULL,
        story_text TEXT NOT NULL,
        timestamp INTEGER NOT NULL
      )
    `);
  }

  /**
   * Call the Workers AI API with Llama 3.3
   */
  private async callAI(
    systemPrompt: string,
    userMessage: string,
    conversationHistory: AIMessage[] = []
  ): Promise<string> {
    const messages: AIMessage[] = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.slice(-4), // Limit context to last 4 messages to save tokens
      { role: "user", content: userMessage },
    ];

    try {
      const response = await this.env.AI.run(
        "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
        {
          messages,
          temperature: 0.8, // Higher temperature for more creative stories
          max_tokens: 400, // Limit response length
          top_p: 0.9,
          presence_penalty: 0.2, // Reduce repetition
          frequency_penalty: 0.2, // Encourage variety
        }
      );

      // Handle the response which might be a ReadableStream or object
      if (response && typeof response === "object" && "response" in response) {
        return (response as { response: string }).response;
      }

      // If it's a different format, try to extract the text
      const text = String(response);
      if (text && text.length > 0) {
        return text;
      }

      throw new Error("No response from AI model");
    } catch (error) {
      console.error("AI API Error:", error);
      throw new Error(
        `Failed to generate story: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
