// Gemini AI service — communicates via backend proxy
const BACKEND = 'http://localhost:3001';

export const GEMINI_MODELS = [
  { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro', description: 'Most capable, best for complex tasks' },
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', description: 'Fast and efficient' },
  { id: 'gemini-1.0-pro', label: 'Gemini 1.0 Pro', description: 'Stable production model' },
  { id: 'gemini-pro-vision', label: 'Gemini Pro Vision', description: 'Multimodal image+text' },
];

/**
 * List available Gemini models
 * @returns {Promise<Array>}
 */
export async function listModels() {
  try {
    const res = await fetch(`${BACKEND}/api/gemini/models`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.models || GEMINI_MODELS;
  } catch {
    return GEMINI_MODELS;
  }
}

/**
 * Generate content with Gemini
 * @param {string} prompt
 * @param {string} modelName
 * @returns {Promise<string>}
 */
export async function generateContent(prompt, modelName = 'gemini-1.5-flash') {
  try {
    const res = await fetch(`${BACKEND}/api/gemini/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model: modelName }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.text || data.content || 'No response generated.';
  } catch (error) {
    console.error('Gemini generateContent error:', error);
    throw error;
  }
}

/**
 * Chat with Gemini (multi-turn)
 * @param {Array<{role: string, content: string}>} messages
 * @param {string} modelName
 * @returns {Promise<string>}
 */
export async function chat(messages, modelName = 'gemini-1.5-flash') {
  try {
    const res = await fetch(`${BACKEND}/api/gemini/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, model: modelName }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.text || data.content || 'No response generated.';
  } catch (error) {
    console.error('Gemini chat error:', error);
    throw error;
  }
}

/**
 * Analyze image with Gemini Vision
 * @param {string} base64Image
 * @param {string} prompt
 * @returns {Promise<string>}
 */
export async function analyzeImageWithGemini(base64Image, prompt = 'Describe this image in detail.') {
  try {
    const res = await fetch(`${BACKEND}/api/gemini/vision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64Image, prompt, model: 'gemini-pro-vision' }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.text || 'Unable to analyze image.';
  } catch (error) {
    console.error('Gemini vision error:', error);
    throw error;
  }
}

/**
 * Stream response from Gemini
 * @param {string} prompt
 * @param {string} modelName
 * @param {function} onChunk
 * @returns {Promise<string>}
 */
export async function streamGenerate(prompt, modelName = 'gemini-1.5-flash', onChunk) {
  try {
    const res = await fetch(`${BACKEND}/api/gemini/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model: modelName }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      fullText += chunk;
      onChunk?.(chunk, fullText);
    }

    return fullText;
  } catch (error) {
    return generateContent(prompt, modelName);
  }
}
