const express = require("express");
const router = express.Router();

const { GoogleGenAI } = require("@google/genai");
const { isLoggedIn } = require("../utils/middleware");
const { createRateLimiter } = require("../utils/rateLimit");

const ai = new GoogleGenAI({});

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyPrefix: "ai",
});

router.post("/ai-solve", isLoggedIn, aiLimiter, async (req, res) => {
  try {
    const { prompt } = req.body;

    if (typeof prompt !== "string" || prompt.trim() === "") {
      return res
        .status(400)
        .json({ success: false, message: "Prompt cannot be empty" });
    }
    if (prompt.length > 4000) {
      return res
        .status(413)
        .json({ success: false, message: "Prompt is too long." });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,

      config: {
        systemInstruction:
          "You are an expert academic professor for QNotes platform. Answer the user's educational, mathematical, or scientific questions clearly with structured step-by-step points.",
      },
    });

    res.json({ success: true, answer: response.text });
  } catch (err) {
    console.error("Gemini API Engine Error:", err);
    res
      .status(500)
      .json({
        success: false,
        message: "AI Engine unavailable. Please try again later.",
      });
  }
});

module.exports = router;
