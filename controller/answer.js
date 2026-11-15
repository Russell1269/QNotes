const mongoose = require("mongoose");
const Questions = require("../models/questionSchema");
const QuestionAnswer = require("../models/questionAnswer");
const ExpressError = require("../utils/ExpressError");
const {
  cleanupUploadedFiles,
  deleteCloudinaryAssets,
  getCloudinaryAssets,
  getUploadedImages,
  getUploadedPdf,
  rollbackUploadedFiles,
} = require("../config/upload");

module.exports.postAnswer = async (req, res, next) => {
  const { id } = req.params;
  const { writtenAnswer } = req.body;

  let newAnswer = new QuestionAnswer({
    question: id,
    writtenAnswer: writtenAnswer,
    imageUrl: getUploadedImages(req),
    fileUrl: getUploadedPdf(req),
    author: req.user._id,
  });
  let question;
  try {
    question = await Questions.findById(id);
  } catch (error) {
    await rollbackUploadedFiles(req, error);
  }
  if (!question) {
    req.flash("error", "Question not found");
    await cleanupUploadedFiles(req);
    throw new ExpressError(404, "Question not found.");
  }
  question.answers.push(newAnswer);
  let answerSaved = false;
  try {
    await newAnswer.save();
    answerSaved = true;
    await question.save();
  } catch (error) {
    req.flash("error", "The answer could not be saved.");
    let databaseRollbackError;
    if (answerSaved) {
      try {
        await QuestionAnswer.findByIdAndDelete(newAnswer._id);
      } catch (rollbackError) {
        console.error("Answer database rollback failed:", rollbackError);
        databaseRollbackError = rollbackError;
      }
    }
    try {
      await cleanupUploadedFiles(req);
    } catch (cleanupError) {
      console.error("Uploaded file rollback failed:", cleanupError);
      req.flash("error", "Uploaded file cleanup was incomplete.");
      throw new ExpressError(
        500,
        "The answer could not be saved and uploaded file cleanup was incomplete.",
      );
    }
    if (databaseRollbackError) {
      throw new ExpressError(
        500,
        "The answer could not be saved and database cleanup was incomplete.",
      );
    }
    throw error;
  }

  req.flash("success", "Answer Added successfully");
  res.redirect(`/question/${id}`);
};

module.exports.editAnswer = async (req, res, next) => {
  const { id, answerId } = req.params;
  if (!req.body || Object.keys(req.body).length === 0) {
    await cleanupUploadedFiles(req);
    req.flash("error", "Something went wrong");
    throw new ExpressError(400, "send valid data.");
  }
  const { writtenAnswer } = req.body;
  let answer;
  try {
    answer = req.answer || (await QuestionAnswer.findById(answerId));
  } catch (error) {
    await rollbackUploadedFiles(req, error);
  }
  if (!answer) {
    await cleanupUploadedFiles(req);
    req.flash("error", "Answer not found.");
    throw new ExpressError(404, "Answer not found.");
  }

  const newImages = getUploadedImages(req);
  const newPdf = getUploadedPdf(req);
  const previousAssets = getCloudinaryAssets({
    imageUrl: newImages ? answer.imageUrl : undefined,
    fileUrl: newPdf ? answer.fileUrl : undefined,
  });

  answer.writtenAnswer = writtenAnswer;
  if (newImages) answer.imageUrl = newImages;
  if (newPdf) answer.fileUrl = newPdf;

  try {
    await answer.save();
  } catch (error) {
    await rollbackUploadedFiles(req, error);
  }

  try {
    await deleteCloudinaryAssets(previousAssets);
  } catch (error) {
    console.error("Previous answer file cleanup failed:", error);
    req.flash("error", "Answer updated, but previous files could not be removed.");
    throw new ExpressError(
      502,
      "Answer updated, but previous files could not be removed.",
    );
  }
  req.flash("success", "Upgradradtion successfull");
  res.redirect(`/question/${id}`);
};

module.exports.deleteAnswer = async (req, res, next) => {
  let { id, answerId } = req.params;

  if (!id || !answerId) {
    req.flash("error", "something went wrong");
    throw new ExpressError(400, "Something went wrong.");
  }
  const answer = req.answer || (await QuestionAnswer.findById(answerId));
  if (!answer) {
    req.flash("error", "Answer not found.");
    throw new ExpressError(404, "Answer not found.");
  }

  try {
    await deleteCloudinaryAssets(getCloudinaryAssets(answer));
  } catch (error) {
    console.error("Answer file deletion failed:", error);
    req.flash("error", "Answer files could not be removed.");
    throw new ExpressError(502, "Answer files could not be removed.");
  }

  await Questions.findByIdAndUpdate(id, { $pull: { answers: answerId } }); //remove from the existing array
  await QuestionAnswer.findByIdAndDelete(answerId);
  req.flash("success", "Deletation successfull");
  res.redirect(`/question/${id}`);
};

module.exports.vote = async (req, res) => {
  const { answerId } = req.params;
  const { voteType } = req.body;
  const userId = new mongoose.Types.ObjectId(req.user._id);

  const answer = await QuestionAnswer.findById(answerId);
  if (!answer) {
    return res
      .status(404)
      .json({ success: false, message: "Answer not found" });
  }

  if (!answer.upvotes) answer.upvotes = [];
  if (!answer.downvotes) answer.downvotes = [];

  const hasUpvoted = answer.upvotes.some(
    (id) => id.toString() === userId.toString(),
  );
  const hasDownvoted = answer.downvotes.some(
    (id) => id.toString() === userId.toString(),
  );
  let userVote = "";
  if (voteType === "yes") {
    if (hasUpvoted) {
      answer.upvotes = answer.upvotes.filter(
        (id) => id.toString() !== userId.toString(),
      );
    } else {
      answer.upvotes.push(userId);
      answer.downvotes = answer.downvotes.filter(
        (id) => id.toString() !== userId.toString(),
      );
      userVote = "yes";
    }
  } else if (voteType === "no") {
    if (hasDownvoted) {
      answer.downvotes = answer.downvotes.filter(
        (id) => id.toString() !== userId.toString(),
      );
    } else {
      answer.downvotes.push(userId);
      answer.upvotes = answer.upvotes.filter(
        (id) => id.toString() !== userId.toString(),
      );
      userVote = "no";
    }
  }

  answer.markModified("upvotes");
  answer.markModified("downvotes");

  await answer.save();

  const yesCount = answer.upvotes.length;
  const noCount = answer.downvotes.length;
  const totalVotes = yesCount + noCount;
  const percentage =
    totalVotes > 0 ? Math.round((yesCount / totalVotes) * 100) : 0;

  return res.json({ success: true, percentage, totalVotes, userVote });
};

module.exports.redirectAnswer = (req, res) => {
  let { id } = req.params;
  res.redirect(`/question/${id}`);
};
