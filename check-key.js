// Sends one tiny message to confirm the key works and has credit.
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY?.trim()) {
  console.log("No key yet: open .env, paste the key after ANTHROPIC_API_KEY= and save.");
  process.exit(1);
}

try {
  const reply = await new Anthropic().messages.create({
    model: "claude-opus-5-6",
    max_tokens: 2000,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: "Greet a customer in the Grand Bazaar in one short sentence." }],
  });
  const text = reply.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  console.log("Key works! Claude says:", text || `(no text, stop reason: ${reply.stop_reason})`);
} catch (err) {
  if (err instanceof Anthropic.AuthenticationError) {
    console.log("Key rejected: check that you copied all of it.");
  } else if (err instanceof Anthropic.APIConnectionError) {
    console.log("Could not reach the API: check the Wi-Fi.");
  } else if (err instanceof Anthropic.APIError) {
    console.log(`API error ${err.status}: ${err.message}`);
  } else {
    throw err;
  }
  process.exitCode = 1;
}
