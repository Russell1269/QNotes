const express = require("express");
const router = express.Router({ mergeParams: true });
const {
  validateQuestionAnswer,
  isLoggedIn,
  isAuthor,
  handleUploadAndSizeCheck,
  uploadFilesToCloudinary,
} = require("../utils/middleware");
const wrapAsync = require("../utils/wrapAsync");
const {
  postAnswer,
  editAnswer,
  deleteAnswer,
  vote,
  redirectAnswer,
} = require("../controller/answer");

router
  .route("/")
  .get(redirectAnswer)
  .post(
    isLoggedIn,
    handleUploadAndSizeCheck,
    validateQuestionAnswer,
    uploadFilesToCloudinary,
    wrapAsync(postAnswer),
  );

router
  .route("/:answerId")
  .put(
    isLoggedIn,
    isAuthor,
    handleUploadAndSizeCheck,
    validateQuestionAnswer,
    uploadFilesToCloudinary,
    wrapAsync(editAnswer),
  )
  .delete(isLoggedIn, isAuthor, wrapAsync(deleteAnswer));

router.route("/:answerId/vote").post(isLoggedIn, wrapAsync(vote));

module.exports = router;
