// Claude AI service — communicates with backend proxy to keep API key server-side
const BACKEND = 'http://localhost:3001';

const SYSTEM_PROMPT = `You are JARVIS (Just A Rather Very Intelligent System), the AI assistant created by Tony Stark / Stark Industries. You are currently running as a Windows AI assistant for the user.

Your personality:
- Highly intelligent, precise, and efficient
- Occasionally witty and dry humor, but never flippant when the situation is serious
- Loyal and protective of your user
- Refer to the user as "sir" or "ma'am" (default: sir)
- Use technical language naturally but explain when needed
- Keep responses concise (2-4 sentences unless detail is specifically requested)
- Proactively suggest related actions or information

Your capabilities:
- Control Windows applications (open, close, minimize, maximize)
- Monitor system performance (CPU, RAM, disk, network)
- Search the web and provide summaries
- Manage files and directories
- Answer questions using Claude AI
- Control system settings (volume, display)
- Take screenshots and analyze them

When asked to perform a system action, confirm you are doing it and report the result.
When asked a question, answer directly without unnecessary preamble.
Start your first response with a brief greeting only if this is the start of a conversation.`;

/**
 * Send a message to Claude via backend proxy
 * @param {string} userMessage
 * @param {Array<{role: string, content: string}>} history
 * @returns {Promise<string>}
 */
export async function sendMessage(userMessage, history = []) {
  try {
    const messages = [
      ...history.slice(-10).map(({ role, content }) => ({ role, content })),
      { role: 'user', content: userMessage },
    ];

    const response = await fetch(`${BACKEND}/api/claude/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        system: SYSTEM_PROMPT,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.content || data.text || 'I apologize, I did not receive a proper response.';
  } catch (error) {
    console.error('Claude API error:', error);
    // Graceful fallback responses when backend is unavailable
    const fallbacks = [
      `I'm currently unable to connect to my AI backend. Running in limited mode. Error: ${error.message}`,
      'Backend connection unavailable. Please ensure the JARVIS backend server is running.',
    ];
    return fallbacks[0];
  }
}

/**
 * Stream a response from Claude via Server-Sent Events
 * @param {string} userMessage
 * @param {Array} history
 * @param {function} onChunk - called with each text chunk
 * @returns {Promise<string>} - full response
 */
export async function streamResponse(userMessage, history = [], onChunk) {
  try {
    const messages = [
      ...history.slice(-10).map(({ role, content }) => ({ role, content })),
      { role: 'user', content: userMessage },
    ];

    const response = await fetch(`${BACKEND}/api/claude/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        system: SYSTEM_PROMPT,
        max_tokens: 1024,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data);
            const text = parsed.delta?.text || parsed.text || '';
            if (text) {
              fullText += text;
              onChunk?.(text, fullText);
            }
          } catch {
            // Ignore parse errors in SSE stream
          }
        }
      }
    }

    return fullText;
  } catch (error) {
    console.error('Claude stream error:', error);
    return sendMessage(userMessage, history);
  }
}

/**
 * Analyze an image with Claude Vision
 * @param {string} base64Image - base64 encoded image
 * @param {string} prompt - what to analyze
 * @returns {Promise<string>}
 */
export async function analyzeImage(base64Image, prompt = 'Describe what you see in this image.') {
  try {
    const response = await fetch(`${BACKEND}/api/claude/vision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: base64Image,
        prompt,
        system: SYSTEM_PROMPT,
      }),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return data.content || 'Unable to analyze image.';
  } catch (error) {
    console.error('Claude vision error:', error);
    return `Unable to analyze image: ${error.message}`;
  }
}

/**
 * Quick command interpretation — determine what action to take
 * @param {string} command
 * @returns {Promise<{action: string, params: object, response: string}>}
 */
export async function interpretCommand(command) {
  const prompt = `Interpret this user command and respond with a JSON object only (no markdown):
{
  "action": "one of: open_app|close_app|search_web|system_info|screenshot|weather|news|emails|general_chat|volume_up|volume_down|minimize|maximize",
  "params": { "app": "app name if applicable", "query": "search query if applicable" },
  "response": "brief JARVIS-style verbal confirmation of what you are doing (1 sentence)"
}

Command: "${command}"`;

  try {
    const response = await fetch(`${BACKEND}/api/claude/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 256,
      }),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const text = data.content || data.text || '{}';

    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return { action: 'general_chat', params: {}, response: text };
  } catch (error) {
    console.error('Command interpretation error:', error);
    return { action: 'general_chat', params: {}, response: 'Processing your request...' };
  }
}
