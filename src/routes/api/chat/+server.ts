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
  if (env.MOCK_AI === "true") {
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        const responseText =
          "This is a mocked response because MOCK_AI is enabled. I can help you with that!\n\nHere is some math: $E=mc^2$ and a block formula:\n\n$$\n\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$\n\n1. First step...\n2. Second step...";
        const chunks = responseText.split(/(?=\s)/);

        for (const chunk of chunks) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          const data = JSON.stringify({ delta: chunk });
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  const {
    messages: rawMessages,
    data: { conversationId, documents },
  } = await request.json();

  const messages = [
    {
      role: "system",
      content:
        "You are a helpful assistant with access to the user's workspace context (exercises, files, and folders). You MUST use LaTeX for all mathematical expressions and symbols. Use single dollar signs for inline math (e.g., $E=mc^2$) and double dollar signs for block math. The frontend supports KaTeX rendering.",
    },
    ...rawMessages,
  ];

  // Current hack until multimodal content is first-class in the SDK
  if (messages.length > 1 && documents) {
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
