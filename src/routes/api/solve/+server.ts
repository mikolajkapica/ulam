import type { RequestHandler } from "@sveltejs/kit";
import { chat, type StreamChunk, toStreamResponse } from "@tanstack/ai";
import { createGemini } from "@tanstack/ai-gemini";
import { env } from "$env/dynamic/private";

async function* logStream(stream: AsyncIterable<StreamChunk>) {
  for await (const chunk of stream) {
    console.log("Stream Chunk:", JSON.stringify(chunk, null, 2));
    yield chunk;
  }
}

export const POST: RequestHandler = async ({ request }) => {
  const {
    messages,
    data: { conversationId, documents },
  } = await request.json();

  // Current hack until multimodal content is first-class in the SDK
  if (messages.length > 0 && documents) {
    const lastMessage = messages[messages.length - 1];
    lastMessage.content = [
      { type: "text", content: lastMessage.content || "" },
      ...documents,
    ];
  }

  const chatStream = chat({
    adapter: createGemini(env.API_KEY),
    messages: messages,
    model: "gemini-2.0-flash",
    conversationId: conversationId,
  });

  const loggedStream = logStream(chatStream);

  return toStreamResponse(loggedStream);
};
