// Runs the in-browser AI model (WebLLM) off the main thread, so the game never freezes while it loads or thinks.
import { WebWorkerMLCEngineHandler } from 'https://esm.run/@mlc-ai/web-llm@0.2';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = e => handler.onmessage(e);
