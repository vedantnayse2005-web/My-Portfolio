const express = require("express");
const rateLimit = require("express-rate-limit");
const { chatWithAi, getAiContext } = require("../controllers/aiContextController");

const router = express.Router();

const aiChatLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many AI chat requests. Please wait a few minutes and try again."
    }
});

router.get("/context", getAiContext);
router.post("/chat", aiChatLimiter, chatWithAi);

module.exports = router;
