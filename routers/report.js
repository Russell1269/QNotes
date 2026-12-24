const express = require("express");
const router = express.Router({ mergeParams: true });
const mongoose = require("mongoose");
const wrapAsync = require("../utils/wrapAsync");
const Report = require("../models/reports");
const {
  validateQuestionAnswer,
  isLoggedIn,
  isAuthor,
  saveRedirectUrl,
} = require("../utils/middleware");
const { postReport } = require("../controller/report");
const { createRateLimiter } = require("../utils/rateLimit");

const reportLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: "report",
});

router.route("/").post(isLoggedIn, reportLimiter, wrapAsync(postReport));

module.exports = router;
