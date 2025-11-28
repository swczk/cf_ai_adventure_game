import { GameSession } from "./game-session";

export interface Env {
  GAME_SESSION: DurableObjectNamespace<GameSession>;
  AI: Ai;
}

// Embedded HTML content
const HTML_CONTENT = `<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Adventure Game - Choose Your Own Path</title>
  <link rel="stylesheet" href="/styles.css">
</head>

<body>
  <div class="container">
    <header>
      <h1>🗡️ AI Adventure Game</h1>
      <p class="subtitle">An interactive story powered by Llama 3.3</p>
    </header>

    <div class="game-container">
      <div id="loading" class="loading">
        <div class="spinner"></div>
        <p>Generating your adventure...</p>
      </div>

      <div id="error" class="error" style="display: none;">
        <p id="error-message"></p>
        <button onclick="location.reload()">Retry</button>
      </div>

      <div id="story-container" style="display: none;">
        <div id="story" class="story"></div>

        <div id="choices" class="choices"></div>

        <div class="action-buttons">
          <button id="reset-btn" class="secondary-btn">Start New Adventure</button>
          <button id="history-btn" class="secondary-btn">View History</button>
        </div>
      </div>

      <div id="history-modal" class="modal" style="display: none;">
        <div class="modal-content">
          <div class="modal-header">
            <h2>Your Journey So Far</h2>
            <button class="close-btn" onclick="closeHistory()">&times;</button>
          </div>
          <div id="history-content" class="history-content"></div>
        </div>
      </div>
    </div>

    <footer>
      <p>Built with Cloudflare Workers AI • Powered by Llama 3.3 70B</p>
    </footer>
  </div>

  <script>
    let sessionId = localStorage.getItem('sessionId');
    let isLoading = false;

    // Start the game when page loads
    window.addEventListener('DOMContentLoaded', startGame);

    async function startGame() {
      if (isLoading) return;
      isLoading = true;

      showLoading();

      try {
        const url = sessionId ? \`/api/start?session=\${sessionId}\` : '/api/start';
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(\`HTTP error! status: \${response.status}\`);
        }

        // Store session ID from response
        const newSessionId = response.headers.get('X-Session-ID');
        if (newSessionId) {
          sessionId = newSessionId;
          localStorage.setItem('sessionId', sessionId);
        }

        const data = await response.json();

        if (data.error) {
          throw new Error(data.error);
        }

        displayStory(data.story);

        if (data.resumed) {
          showNotification('Welcome back! Continuing your adventure...');
        }
      } catch (error) {
        console.error('Error starting game:', error);
        showError(\`Failed to start game: \${error.message}\`);
      } finally {
        isLoading = false;
      }
    }

    async function makeChoice(choice) {
      if (isLoading) return;
      isLoading = true;

      disableChoices();
      showLoading();

      try {
        const response = await fetch(\`/api/choice?session=\${sessionId}\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ choice })
        });

        if (!response.ok) {
          throw new Error(\`HTTP error! status: \${response.status}\`);
        }

        const data = await response.json();

        if (data.error) {
          throw new Error(data.error);
        }

        displayStory(data.story);
      } catch (error) {
        console.error('Error processing choice:', error);
        showError(\`Failed to process choice: \${error.message}\`);
      } finally {
        isLoading = false;
      }
    }

    function displayStory(text) {
      hideLoading();
      hideError();

      const storyContainer = document.getElementById('story-container');
      const storyDiv = document.getElementById('story');
      const choicesDiv = document.getElementById('choices');

      storyContainer.style.display = 'block';
      storyDiv.textContent = text;

      // Parse choices from the story text
      const choiceRegex = /Choice ([ABC]):/gi;
      const hasChoices = choiceRegex.test(text);

      if (hasChoices) {
        choicesDiv.innerHTML = '';
        ['A', 'B', 'C'].forEach(choice => {
          const btn = document.createElement('button');
          btn.className = 'choice-btn';
          btn.textContent = \`Choice \${choice}\`;
          btn.onclick = () => makeChoice(choice);
          choicesDiv.appendChild(btn);
        });
      } else {
        choicesDiv.innerHTML = '<p class="no-choices">The story continues...</p>';
      }

      // Scroll to show new content
      storyContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function disableChoices() {
      const buttons = document.querySelectorAll('.choice-btn');
      buttons.forEach(btn => btn.disabled = true);
    }

    function showLoading() {
      document.getElementById('loading').style.display = 'block';
      document.getElementById('story-container').style.display = 'none';
      document.getElementById('error').style.display = 'none';
    }

    function hideLoading() {
      document.getElementById('loading').style.display = 'none';
    }

    function showError(message) {
      hideLoading();
      document.getElementById('error-message').textContent = message;
      document.getElementById('error').style.display = 'block';
      document.getElementById('story-container').style.display = 'none';
    }

    function hideError() {
      document.getElementById('error').style.display = 'none';
    }

    function showNotification(message) {
      // Simple notification (could be enhanced with a toast library)
      console.log('Notification:', message);
    }

    // Reset game
    document.getElementById('reset-btn').addEventListener('click', async () => {
      if (!confirm('Are you sure you want to start a new adventure? Your current progress will be lost.')) {
        return;
      }

      try {
        await fetch(\`/api/reset?session=\${sessionId}\`, { method: 'POST' });
        localStorage.removeItem('sessionId');
        sessionId = null;
        location.reload();
      } catch (error) {
        console.error('Error resetting game:', error);
        alert('Failed to reset game. Please refresh the page.');
      }
    });

    // View history
    document.getElementById('history-btn').addEventListener('click', async () => {
      try {
        const response = await fetch(\`/api/history?session=\${sessionId}\`);
        const data = await response.json();

        const historyContent = document.getElementById('history-content');
        historyContent.innerHTML = '';

        if (data.events && data.events.length > 0) {
          data.events.forEach((event, index) => {
            const eventDiv = document.createElement('div');
            eventDiv.className = 'history-event';

            const header = document.createElement('div');
            header.className = 'history-header';
            header.textContent = \`\${index + 1}. Choice: \${event.choice}\`;

            const text = document.createElement('div');
            text.className = 'history-text';
            text.textContent = event.story_text;

            eventDiv.appendChild(header);
            eventDiv.appendChild(text);
            historyContent.appendChild(eventDiv);
          });
        } else {
          historyContent.innerHTML = '<p>No history yet. Start your adventure!</p>';
        }

        document.getElementById('history-modal').style.display = 'flex';
      } catch (error) {
        console.error('Error fetching history:', error);
        alert('Failed to load history.');
      }
    });

    function closeHistory() {
      document.getElementById('history-modal').style.display = 'none';
    }

    // Close modal when clicking outside
    document.getElementById('history-modal').addEventListener('click', (e) => {
      if (e.target.id === 'history-modal') {
        closeHistory();
      }
    });
  </script>
</body>

</html>`;

// Embedded CSS content
const CSS_CONTENT = `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
  color: #333;
  line-height: 1.6;
}

.container {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
}

header {
  text-align: center;
  color: white;
  margin-bottom: 30px;
  padding: 30px 0;
}

header h1 {
  font-size: 2.5em;
  margin-bottom: 10px;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

.subtitle {
  font-size: 1.2em;
  opacity: 0.9;
}

.game-container {
  background: white;
  border-radius: 15px;
  padding: 30px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
  min-height: 400px;
}

.loading {
  text-align: center;
  padding: 60px 20px;
}

.spinner {
  border: 4px solid #f3f3f3;
  border-top: 4px solid #667eea;
  border-radius: 50%;
  width: 50px;
  height: 50px;
  animation: spin 1s linear infinite;
  margin: 0 auto 20px;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

.error {
  text-align: center;
  padding: 40px 20px;
  color: #dc3545;
}

.error button {
  margin-top: 20px;
  padding: 10px 30px;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 16px;
}

.error button:hover {
  background: #c82333;
}

.story {
  white-space: pre-wrap;
  line-height: 1.8;
  font-size: 1.1em;
  margin-bottom: 30px;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 10px;
  border-left: 4px solid #667eea;
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-bottom: 30px;
}

.choice-btn {
  padding: 15px 25px;
  font-size: 1.1em;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  font-weight: 500;
}

.choice-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
}

.choice-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.no-choices {
  text-align: center;
  color: #666;
  font-style: italic;
}

.action-buttons {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-top: 20px;
}

.secondary-btn {
  padding: 10px 20px;
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.2s;
}

.secondary-btn:hover {
  background: #5a6268;
}

.modal {
  display: none;
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 15px;
  max-width: 800px;
  max-height: 80vh;
  width: 90%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 2px solid #e9ecef;
}

.modal-header h2 {
  margin: 0;
  color: #667eea;
}

.close-btn {
  background: none;
  border: none;
  font-size: 30px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 30px;
  height: 30px;
  line-height: 1;
}

.close-btn:hover {
  color: #333;
}

.history-content {
  padding: 20px;
  overflow-y: auto;
}

.history-event {
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 10px;
  border-left: 4px solid #667eea;
}

.history-header {
  font-weight: bold;
  color: #667eea;
  margin-bottom: 10px;
}

.history-text {
  color: #555;
  white-space: pre-wrap;
  line-height: 1.6;
}

footer {
  text-align: center;
  color: white;
  margin-top: 30px;
  padding: 20px;
  opacity: 0.8;
}

@media (max-width: 768px) {
  header h1 {
    font-size: 2em;
  }

  .game-container {
    padding: 20px;
  }

  .story {
    font-size: 1em;
    padding: 15px;
  }

  .choice-btn {
    padding: 12px 20px;
    font-size: 1em;
  }

  .modal-content {
    width: 95%;
    max-height: 90vh;
  }
}`;

// Export the GameSession class so Cloudflare Workers can instantiate it
export { GameSession };

/**
 * Main Worker entry point
 * Routes requests to Durable Objects or serves the frontend
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Serve static frontend for root path
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(HTML_CONTENT, {
        headers: {
          "Content-Type": "text/html;charset=UTF-8",
        },
      });
    }

    // Serve CSS file
    if (url.pathname === "/styles.css") {
      return new Response(CSS_CONTENT, {
        headers: {
          "Content-Type": "text/css;charset=UTF-8",
        },
      });
    }

    // All API routes go through Durable Objects
    if (url.pathname.startsWith("/api/")) {
      return await handleAPIRequest(request, env);
    }

    // 404 for any other path
    return new Response("Not Found", { status: 404 });
  },
};

/**
 * Handle API requests by routing to the appropriate Durable Object
 */
async function handleAPIRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);

  // Get or create session ID
  let sessionId = url.searchParams.get("session");

  if (!sessionId) {
    // Generate a new session ID for new players
    sessionId = crypto.randomUUID();
  }

  // Get the Durable Object stub using the session ID
  const id = env.GAME_SESSION.idFromName(sessionId);
  const stub = env.GAME_SESSION.get(id);

  // Strip /api/ from the pathname before forwarding
  const apiPath = url.pathname.replace("/api", "");
  const newUrl = new URL(apiPath, url.origin);
  newUrl.search = url.search;

  // Create a new request with the modified URL
  const modifiedRequest = new Request(newUrl.toString(), {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });

  // Forward the request to the Durable Object
  const response = await stub.fetch(modifiedRequest);

  // Add session ID to response headers so the frontend knows it
  const newResponse = new Response(response.body, response);
  newResponse.headers.set("X-Session-ID", sessionId);

  return newResponse;
}
