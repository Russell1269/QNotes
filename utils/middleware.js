const questionSchema = require("../models/questionSchema");
const { answerJoiSchema, questionJoiSchema } = require("../schema");
const ExpressError = require("./ExpressError");
const Question = require("../models/questionSchema");
const Answer = require("../models/questionAnswer");
const multer = require("multer");
const crypto = require("node:crypto");
const {
  MAX_IMAGE_SIZE,
  MAX_PDF_SIZE,
  isValidFileContent,
  upload,
  uploadCloudinary,
  cleanupUploadedFiles,
} = require("../config/upload");

module.exports.validateQuestion = (req, res, next) => {
  const { error } = questionJoiSchema.validate(req.body, {
    abortEarly: false,
  });
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    throw new ExpressError(400, errMsg);
  } else {
    next();
  }
};

module.exports.validateQuestionAnswer = (req, res, next) => {
  let { error } = answerJoiSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    throw new ExpressError(400, errMsg);
  } else {
    next();
  }
};

module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    const isApiOrFetch =
      req.xhr ||
      req.originalUrl.startsWith("/ai/ai-history") ||
      req.originalUrl.startsWith("/api/") ||
      req.headers.accept?.includes("application/json");

    if (isApiOrFetch) {
      return res.status(401).json({
        success: false,
        message: "Please log in to continue.",
      });
    }

    if (req.method === "GET") {
      req.session.redirectUrl = req.originalUrl;
    }
    req.flash(
      "error",
      "To perform this particular task you have to be logged in.",
    );
    return res.redirect("/login");
  }

  next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
  if (req.session.redirectUrl) {
    res.locals.redirectUrl = req.session.redirectUrl;
    delete req.session.redirectUrl;
  }
  next();
};

module.exports.isOwner = async (req, res, next) => {
  let { id } = req.params;
  let qdata = await Question.findById(id);
  if (!qdata) {
    req.flash("error", "Question not found.");
    return next(new ExpressError(404, "Question not found."));
  }
  if (
    (!qdata.owner || !qdata.owner._id.equals(res.locals.currentUser._id)) &&
    req.user.role !== "admin"
  ) {
    req.flash("error", "You do not have permission to do that!");
    return res.redirect(`/question/${id}`);
  }
  next();
};

module.exports.isAuthor = async (req, res, next) => {
  let { id, answerId } = req.params;
  let aData = await Answer.findById(answerId).populate("author");
  if (!aData) {
    req.flash("error", "Answer not found.");
    return next(new ExpressError(404, "Answer not found."));
  }
  if (!aData.question || !aData.question.equals(id)) {
    req.flash("error", "Answer does not belong to this question.");
    return next(new ExpressError(404, "Answer not found."));
  }
  if (
    (!aData.author || !aData.author._id.equals(res.locals.currentUser._id)) &&
    req.user.role !== "admin"
  ) {
    req.flash("error", "You are not the author of this.");
    return res.redirect(`/question/${id}`);
  }
  req.answer = aData;
  next();
};

module.exports.isAdmin = async (req, res, next) => {
  if (req.isAuthenticated() && req.user.role === "admin") {
    return next();
  }
  req.flash("error", "You do not have permission to access this page!");
  res.redirect("/question");
};

module.exports.isProfileComplete = (req, res, next) => {
  if (req.isAuthenticated()) {
    const hasTempUsername =
      req.user.username && req.user.username.startsWith("google_");
    const hasNoUniversity =
      !req.user.university || req.user.university === "Not Provided Yet";

    if (hasTempUsername || hasNoUniversity) {
      req.flash(
        "error",
        "Please set your username and university name to continue.",
      );
      return res.redirect("/complete-profile");
    }
  }
  next();
};

module.exports.handleUploadAndSizeCheck = (req, res, next) => {
  const uploadFields = upload.fields([
    { name: "imageUrl", maxCount: 4 },
    { name: "fileUrl", maxCount: 1 },
  ]);

  uploadFields(req, res, (err) => {
    if (err) {
      const isUploadTooLarge =
        err instanceof multer.MulterError &&
        ["LIMIT_FILE_SIZE", "LIMIT_FIELD_VALUE", "LIMIT_PART_COUNT"].includes(
          err.code,
        );
      const status = isUploadTooLarge ? 413 : 400;
      const message = isUploadTooLarge
        ? err.code === "LIMIT_FILE_SIZE"
          ? "Each image must be 15 MB or smaller; PDFs must be 5 MB or smaller."
          : "The upload request exceeds allowed size or field limits."
        : err.message || "Invalid upload.";
      req.flash("error", message);
      return next(new ExpressError(status, message));
    }

    for (const [fieldName, files] of Object.entries(req.files || {})) {
      for (const file of files) {
        const maxSize = fieldName === "fileUrl" ? MAX_PDF_SIZE : MAX_IMAGE_SIZE;
        if (file.size > maxSize) {
          const message =
            fieldName === "fileUrl"
              ? "PDF files must be 5 MB or smaller."
              : "Images must be 15 MB or smaller.";
          req.flash("error", message);
          return next(new ExpressError(413, message));
        }
        if (!isValidFileContent(file)) {
          const message =
            "The uploaded file is empty, malformed, or does not match its file type.";
          req.flash("error", message);
          return next(new ExpressError(400, message));
        }
      }
    }

    next();
  });
};

module.exports.uploadFilesToCloudinary = async (req, res, next) => {
  req.uploadedAssets = [];
  try {
    for (const files of Object.values(req.files || {})) {
      for (const file of files) {
        const asset = await uploadCloudinary(file);
        file.url = asset.url;
        file.fileName = asset.fileName;
        file.resourceType = asset.resourceType;
        req.uploadedAssets.push(asset);
      }
    }
    next();
  } catch (error) {
    try {
      await cleanupUploadedFiles(req);
    } catch (cleanupError) {
      console.error("Cloudinary upload rollback failed:", cleanupError);
      req.flash(
        "error",
        "Upload failed and temporary file cleanup was incomplete.",
      );
      return next(
        new ExpressError(
          500,
          "Upload failed and temporary file cleanup was incomplete.",
        ),
      );
    }

    console.error("Cloudinary upload failed:", error);
    req.flash("error", "File upload failed. Please try again.");
    next(new ExpressError(502, "File upload failed. Please try again."));
  }
};

//cross site request forgery protection
module.exports.csrfProtection = (req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }

  res.locals.csrfToken = req.session.csrfToken;
  next();
};

//csrf verify only middleware for specific routes
module.exports.verifyCsrfToken = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  const suppliedToken =
    req.get("x-csrf-token") || req.body?.["_csrf"] || req.query?._csrf;
  const origin = req.get("origin");
  const host = req.get("host");
  let sameOrigin = false;
  if (origin && host) {
    try {
      sameOrigin = new URL(origin).host === host;
    } catch (_) {
      sameOrigin = false;
    }
  }
  if (
    !sameOrigin &&
    (typeof suppliedToken !== "string" ||
      suppliedToken !== req.session.csrfToken)
  ) {
    return res.status(403).json({
      success: false,
      message: "Invalid CSRF token.",
    });
  }

  if (req.body && req.body._csrf) {
    delete req.body._csrf;
  }
  next();
};
