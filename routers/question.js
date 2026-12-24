const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsync");
const {
  validateQuestion,
  isLoggedIn,
  isOwner,
  handleUploadAndSizeCheck,
  uploadFilesToCloudinary,
} = require("../utils/middleware");
const {
  index,
  postQuestion,
  formForPostQuestion,
  detailQuestion,
  deleteQuestionItsAssociates,
  editQuestionsForm,
  postUpdatedQuestion,
} = require("../controller/question");
const { createRateLimiter } = require("../utils/rateLimit");

const uploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: "question-upload",
});

router
  .route("/")
  .get(wrapAsync(index))
  .post(
    isLoggedIn,
    uploadLimiter,
    handleUploadAndSizeCheck,
    validateQuestion,
    uploadFilesToCloudinary,
    wrapAsync(postQuestion),
  );

router.route("/new").get(isLoggedIn, formForPostQuestion);

router
  .route("/:id")
  .get(wrapAsync(detailQuestion))
  .delete(isLoggedIn, isOwner, wrapAsync(deleteQuestionItsAssociates));

router
  .route("/:id/edit")
  .get(isLoggedIn, isOwner, wrapAsync(editQuestionsForm));

router
  .route("/:id/update")
  .put(
    isLoggedIn,
    uploadLimiter,
    isOwner,
    handleUploadAndSizeCheck,
    validateQuestion,
    uploadFilesToCloudinary,
    wrapAsync(postUpdatedQuestion),
  );

module.exports = router;
