const express = require("express");
const router = express.Router();
const {
  listDepartments,
  listSubjects,
  newDepartment,
  listOfSubjects,
  subjectList,
} = require("../controller/department");
const { isLoggedIn, isAdmin } = require("../utils/middleware");
const wrapAsync = require("../utils/wrapAsync");

router
  .route("/")
  .get(wrapAsync(listDepartments))
  .post(isLoggedIn, isAdmin, wrapAsync(newDepartment));

router.route("/:slug").get(wrapAsync(subjectList));

router.route("/:slug/:subjectSlug").get(wrapAsync(listOfSubjects));

// router
//   .route("/departments")
//   .post(isLoggedIn, isAdmin, wrapAsync(newDepartment));
// router.route("/subjects").get(wrapAsync(listSubjects));

module.exports = router;
