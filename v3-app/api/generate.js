module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are allowed."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "AI API key is not configured."
    });
  }

  try {
    const {
      subject,
      chapter,
      topic,
      type,
      difficulty,
      count
    } = req.body || {};

    if (!subject || !chapter || !type) {
      return res.status(400).json({
        error: "Subject, chapter and question type are required."
      });
    }

    const safeCount = Math.min(
      Math.max(Number(count) || 5, 1),
      10
    );

    const prompt = `
You are an educational question generator for Bangladeshi
HSC and university admission students.

Generate ${safeCount} questions in Bengali.

Subject: ${subject}
Chapter: ${chapter}
Topic: ${topic || "General"}
Question type: ${type}
Difficulty: ${difficulty || "Medium"}

Requirements:
- Follow the educational level of Bangladesh.
- Make questions clear and academically useful.
- Do not invent textbook references.
- For MCQ, provide four options A, B, C, D.
- Give the correct answer and a short explanation.
- If uncertain about a fact, do not present it as certain.

Return valid JSON only, using this structure:
{
  "questions": [
    {
      "question": "Question text",
      "options": {
        "A": "Option A",
        "B": "Option B",
        "C": "Option C",
        "D": "Option D"
      },
      "answer": "A",
      "explanation": "Explanation"
    }
  ]
}

For Short or Written questions, options may be empty.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.5
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(502).json({
        error: "AI service request failed."
      });
    }

    const text =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      return res.status(502).json({
        error: "AI returned an empty response."
      });
    }

    const result = JSON.parse(text);

    return res.status(200).json(result);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "Question generation failed."
    });
  }
};
