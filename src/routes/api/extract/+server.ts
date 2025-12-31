import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";

export const POST: RequestHandler = async ({ request }) => {
  const { file, apiKey: clientApiKey } = await request.json();

  if (env.MOCK_AI === "true") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return json({
      exercises: [
        "Explain the difference between a process and a thread.",
        "Calculate the derivative of $f(x) = x^2 + \\sin(x)$.",
        "Solve for $x$ in the equation: $$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$",
        "What is the time complexity of QuickSort in the worst case?",
        "Define the CAP theorem.",
        "How does a hash map handle collisions?",
        "Describe the OSI model layers.",
      ],
    });
  }

  const apiKey = clientApiKey || env.API_KEY;

  if (!file || !file.data || !file.mimeType) {
    return json(
      { error: "File data and mimeType are required" },
      { status: 400 },
    );
  }

  if (!apiKey) {
    return json({ error: "API Key is required" }, { status: 401 });
  }

  // Strip base64 prefix if present (e.g., "data:image/png;base64,...")
  const base64Data = file.data.includes(",")
    ? file.data.split(",")[1]
    : file.data;

  const prompt = `
    You are an expert at extracting exercises and questions from educational materials.
    Please analyze the attached document and extract all the exercises, questions, or problems found within it.

    For any mathematical expressions, symbols, or formulas, you MUST use LaTeX notation.
    Use single dollar signs for inline math (e.g., $x^2$) and double dollar signs for block math.

    Return the result as a raw JSON array of strings.
    Example: ["Question 1 text...", "Question 2 text..."]

    Keep the exercises faithful to the original text.
    If no exercises are found, return an empty array [].
  `;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: file.mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            response_mime_type: "application/json",
          },
        }),
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Gemini API error:", JSON.stringify(errorData, null, 2));
      return json(
        { error: "Failed to process file with Gemini" },
        { status: response.status },
      );
    }

    const result = await response.json();
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      return json({ exercises: [] });
    }

    let exercises: string[] = [];
    try {
      exercises = JSON.parse(text);
    } catch (_e) {
      console.error("Failed to parse JSON:", text);
      // Attempt cleanup if strict JSON response wasn't returned despite mime_type
      const cleaned = text.replace(/```json|```/g, "").trim();
      try {
        exercises = JSON.parse(cleaned);
      } catch (_e2) {
        return json(
          { error: "Failed to parse generated exercises" },
          { status: 500 },
        );
      }
    }

    if (!Array.isArray(exercises)) {
      return json({ error: "Response is not an array" }, { status: 500 });
    }

    return json({ exercises });
  } catch (error) {
    console.error("Extraction error:", error);
    return json({ error: "Internal server error" }, { status: 500 });
  }
};
