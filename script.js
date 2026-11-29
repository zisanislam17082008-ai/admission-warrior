async function generateAIQuestions({
  subject,
  chapter,
  topic,
  type,
  difficulty,
  count
}) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      subject,
      chapter,
      topic,
      type,
      difficulty,
      count
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "AI generation failed");
  }

  return data.questions;
}
