const express = require("express");
const router = express.Router({ mergeParams: true });
const {
  validateQuestionAnswer,
  isLoggedIn,
  isAuthor,
  handleUploadAndSizeCheck,
  uploadFilesToCloudinary,
  csrfProtection,
  verifyCsrfToken,
} = require("../utils/middleware");
const wrapAsync = require("../utils/wrapAsync");
const {
  postAnswer,
  editAnswer,
  deleteAnswer,
  vote,
  redirectAnswer,
} = require("../controller/answer");
const { createRateLimiter } = require("../utils/rateLimit");

const answerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: "answer",
});

router
  .route("/")
  .get(redirectAnswer)
  .post(
    isLoggedIn,
    answerLimiter,
    handleUploadAndSizeCheck,
    verifyCsrfToken,
    validateQuestionAnswer,
    uploadFilesToCloudinary,
    wrapAsync(postAnswer),
  );

router
  .route("/:answerId")
  .put(
    isLoggedIn,
    answerLimiter,
    isAuthor,
    handleUploadAndSizeCheck,
    verifyCsrfToken,
    validateQuestionAnswer,
    uploadFilesToCloudinary,
    wrapAsync(editAnswer),
  )
  .delete(isLoggedIn, isAuthor, verifyCsrfToken, wrapAsync(deleteAnswer));

router.route("/:answerId/vote").post(isLoggedIn, wrapAsync(vote));

module.exports = router;
