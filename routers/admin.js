const express = require("express");
const router = express.Router({ mergeParams: true });
const { isLoggedIn, isAdmin } = require("../utils/middleware");
const wrapAsync = require("../utils/wrapAsync");
const { dashboard, deleteReport } = require("../controller/dashboard");
const {
  adminTaxonomy,
  createDepartment,
  renameDepartment,
  mergeDepartment,
  deleteDepartment,
  createSubject,
  renameSubject,
  mergeSubject,
  deleteSubject,
} = require("../controller/department");

router.route("/dashboard").get(isLoggedIn, isAdmin, wrapAsync(dashboard));

router
  .route("/report/:id")
  .delete(isLoggedIn, isAdmin, wrapAsync(deleteReport));

router.route("/taxonomy").get(isLoggedIn, isAdmin, wrapAsync(adminTaxonomy));
router
  .route("/departments")
  .post(isLoggedIn, isAdmin, wrapAsync(createDepartment));
router
  .route("/departments/:departmentId")
  .put(isLoggedIn, isAdmin, wrapAsync(renameDepartment))
  .delete(isLoggedIn, isAdmin, wrapAsync(deleteDepartment));
router
  .route("/departments/:departmentId/merge")
  .post(isLoggedIn, isAdmin, wrapAsync(mergeDepartment));
router.route("/subjects").post(isLoggedIn, isAdmin, wrapAsync(createSubject));
router
  .route("/subjects/:subjectId")
  .put(isLoggedIn, isAdmin, wrapAsync(renameSubject))
  .delete(isLoggedIn, isAdmin, wrapAsync(deleteSubject));
router
  .route("/subjects/:subjectId/merge")
  .post(isLoggedIn, isAdmin, wrapAsync(mergeSubject));

module.exports = router;
