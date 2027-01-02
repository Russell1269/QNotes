// const express = require("express");
// const router = express.Router();

// const { GoogleGenAI } = require("@google/genai");
// const { isLoggedIn } = require("../utils/middleware");
// const { createRateLimiter } = require("../utils/rateLimit");
// const AiChat = require("../models/aiChat");

// const ai = new GoogleGenAI({});

// const aiLimiter = createRateLimiter({
//   windowMs: 60 * 1000,
//   max: 10,
//   keyPrefix: "ai",
// });

// router.get("/ai-history", isLoggedIn, async (req, res) => {
//   try {
//     const chat = await AiChat.findOne({ user: req.user._id });
//     res.json({
//       success: true,
//       messages: chat ? chat.messages : [],
//     });
//   } catch (err) {
//     console.error("Error fetching AI chat history:", err);
//     res
//       .status(500)
//       .json({ success: false, message: "Failed to fetch chat history." });
//   }
// });

// router.post("/ai-solve", isLoggedIn, aiLimiter, async (req, res) => {
//   try {
//     const { prompt } = req.body;

//     if (typeof prompt !== "string" || prompt.trim() === "") {
//       return res
//         .status(400)
//         .json({ success: false, message: "Prompt cannot be empty" });
//     }
//     if (prompt.length > 4000) {
//       return res
//         .status(413)
//         .json({ success: false, message: "Prompt is too long." });
//     }

//     let chat = await AiChat.findOne({ user: req.user._id });
//     if (!chat) {
//       chat = new AiChat({ user: req.user._id, messages: [] });
//     }

//     const formattedContent = chat.messages.slice(-10).map((msg) => ({
//       role: msg.role,
//       text: msg.text,
//     })).lean();

//     formattedContent.push({ role: "user", text: prompt });

//     res.setHeader("Content-Type", "text/plain; charset=utf-8");
//     res.setHeader("Transfer-Encoding", "chunked");

//     const response = await ai.models.generateContentStream({
//       model: "gemini-3.5-flash",
//       contents: formattedContent,

//       config: {
//         systemInstruction:
//           "You are an expert academic professor for QNotes platform. Answer the user's educational, mathematical, or scientific questions clearly with structured step-by-step points.",
//         maxOutputTokens: 800,
//       },
//     });

//     let fullAiAnswer = "";
//     for await (const chunk of response) {
//       const textChunk = chunk.text || "";
//       if (textChunk) {
//         fullAiAnswer += textChunk;
//         res.write(textChunk);
//       }
//     }
//     res.end();

//     const aiAnswer = fullAiAnswer;

//     chat.messages.push({ role: "user", text: prompt });
//     chat.messages.push({ role: "model", text: aiAnswer });
//     await chat.save();

//     res.json({ success: true, answer: aiAnswer });
//   } catch (err) {
//     console.error("Gemini API Engine Error:", err);
//     res.status(500).json({
//       success: false,
//       message: "AI Engine unavailable. Please try again later.",
//     });
//   }
// });

const express = require("express");
const router = express.Router();

const { GoogleGenAI } = require("@google/genai");
const { isLoggedIn } = require("../utils/middleware");
const { createRateLimiter } = require("../utils/rateLimit");
const AiChat = require("../models/aiChat");

const ai = new GoogleGenAI({});

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyPrefix: "ai",
});

// ১. আগের চ্যাট হিস্ট্রি লোড করা
router.get("/ai-history", isLoggedIn, async (req, res) => {
  try {
    const chat = await AiChat.findOne(
      { user: req.user._id },
      { messages: { $slice: -20 } }
    ).lean();

    res.json({
      success: true,
      messages: chat ? chat.messages : [],
    });
  } catch (err) {
    console.error("Fetch Chat History Error:", err);
    res.status(500).json({ success: false, message: "Failed to load chat history." });
  }
});

// ২. দ্রুত স্ট্রিমিং রেসপন্স ও ডাটাবেজ সেভ
router.post("/ai-solve", isLoggedIn, aiLimiter, async (req, res) => {
  try {
    const { prompt } = req.body;

    if (typeof prompt !== "string" || prompt.trim() === "") {
      return res.status(400).json({ success: false, message: "Prompt cannot be empty" });
    }
    if (prompt.length > 4000) {
      return res.status(413).json({ success: false, message: "Prompt is too long." });
    }

    // শুধু শেষ ১০টি মেসেজ আনা (দ্রুত করার জন্য)
    const existingChat = await AiChat.findOne(
      { user: req.user._id },
      { messages: { $slice: -10 } }
    ).lean();

    const formattedContents = (existingChat ? existingChat.messages : []).map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    }));

    formattedContents.push({
      role: "user",
      parts: [{ text: prompt }],
    });

    // স্ট্রিমিং হেডার সেট করা
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Transfer-Encoding", "chunked");
    res.setHeader("Cache-Control", "no-cache");

    const responseStream = await ai.models.generateContentStream({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        // thinkingConfig: {
        //   thinkingLevel: "minimal", // থিংকিং টাইম একদম কমিয়ে দ্রুত উত্তর দেবে
        // },
        systemInstruction:
          "You are an expert academic professor for QNotes platform. Give concise, clear, and structured step-by-step answers.",
        maxOutputTokens: 800,
      },
    });

    let fullAiAnswer = "";

    for await (const chunk of responseStream) {
      const textChunk = chunk.text || "";
      if (textChunk) {
        fullAiAnswer += textChunk;
        res.write(textChunk);
      }
    }

    res.end(); // ক্লায়েন্টের কাছে পাঠানো শেষ

    // ব্যাকগ্রাউন্ডে ডাটাবেজে সেভ করা
    if (fullAiAnswer.trim() !== "") {
      await AiChat.findOneAndUpdate(
        { user: req.user._id },
        {
          $push: {
            messages: {
              $each: [
                { role: "user", text: prompt },
                { role: "model", text: fullAiAnswer },
              ],
              $slice: -30,
            },
          },
        },
        { upsert: true }
      );
    }
  } catch (err) {
    console.error("Gemini API Engine Error:", err);
    // হেডার একবার পাঠানো হয়ে গেলে আর res.json() কল করা যাবে না
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "AI Engine unavailable. Please try again later.",
      });
    } else {
      res.end();
    }
  }
});

module.exports = router;




router.delete("/ai-history", isLoggedIn, async (req, res) => {
  try {
    await AiChat.findOneAndDelete({ user: req.user._id });
    res.json({ success: true, message: "Chat history deleted successfully." });
  } catch (err) {
    console.error("Error deleting AI chat history:", err);
    res.status(500).json({
      success: false,
      message: "Failed to delete chat history.",
    });
  }
});

module.exports = router;
