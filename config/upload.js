const { randomUUID } = require("node:crypto");
const multer = require("multer");
const path = require("node:path");
const cloudinary = require("./cloudinary");
const ExpressError = require("../utils/ExpressError");

const MAX_IMAGE_SIZE = 15 * 1024 * 1024;
const MAX_PDF_SIZE = 5 * 1024 * 1024;

const MIME_TYPES = {
  ".jpg": ["image/jpeg", "image/jpg"],
  ".jpeg": ["image/jpeg", "image/jpg"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
  ".pdf": ["application/pdf"],
};

const MIME_MESSAGES =
  "Only JPG, JPEG, PNG, WebP images and PDF documents are allowed.";

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  const acceptedMimeTypes = MIME_TYPES[extension];

  if (!acceptedMimeTypes || !acceptedMimeTypes.includes(file.mimetype)) {
    return callback(new Error(MIME_MESSAGES));
  }

  callback(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 5,
    fields: 20,
    fieldSize: 64 * 1024,
    parts: 25,
  },
  fileFilter,
});

function isValidFileContent(file) {
  const buffer = file.buffer;
  const extension = path.extname(file.originalname || "").toLowerCase();

  if (!buffer || buffer.length === 0) return false;

  if (extension === ".jpg" || extension === ".jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (extension === ".png") {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    );
  }

  if (extension === ".webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  if (extension === ".pdf") {
    return (
      buffer.subarray(0, 5).toString("ascii") === "%PDF-" &&
      buffer.lastIndexOf(Buffer.from("%%EOF")) !== -1
    );
  }

  return false;
}

function getFileKind(file) {
  return path.extname(file.originalname || "").toLowerCase() === ".pdf"
    ? "pdf"
    : "image";
}

function ensureCloudinaryConfigured() {
  const missing = ["CLOUD_NAME", "CLOUD_API_KEY", "CLOUD_API_SECRET"].filter(
    (key) => !process.env[key],
  );
  if (missing.length) {
    throw new Error(`Missing Cloudinary configuration: ${missing.join(", ")}`);
  }
}

function uploadCloudinary(file) {
  ensureCloudinaryConfigured();

  const kind = getFileKind(file);
  const resourceType = kind === "pdf" ? "raw" : "image";
  const publicId = `${randomUUID()}${kind === "pdf" ? ".pdf" : ""}`;
  const options = {
    folder: kind === "pdf" ? "QNotes/pdfs" : "QNotes/images",
    resource_type: resourceType,
    type: "upload",
    public_id: publicId,
    overwrite: false,
    unique_filename: false,
    use_filename: false,
  };

  return new Promise((resolve, reject) => {
    let stream;
    try {
      stream = cloudinary.uploader.upload_stream(options, (error, result) => {
        if (error) return reject(error);
        if (!result || !result.secure_url || !result.public_id) {
          return reject(new Error("Cloudinary returned an incomplete upload."));
        }
        resolve({
          url: result.secure_url,
          fileName: result.public_id,
          resourceType,
        });
      });
      stream.end(file.buffer);
    } catch (error) {
      reject(error);
    }
  });
}

async function deleteCloudinaryAssets(assets) {
  const deleted = new Set();
  for (const asset of assets) {
    if (!asset || !asset.fileName) continue;
    const key = `${asset.resourceType || "image"}:${asset.fileName}`;
    if (deleted.has(key)) continue;
    deleted.add(key);

    const result = await cloudinary.uploader.destroy(asset.fileName, {
      resource_type: asset.resourceType || "image",
      type: "upload",
    });

    if (!result || !["ok", "not found"].includes(result.result)) {
      throw new Error(
        `Cloudinary did not delete asset ${asset.fileName}: ${
          result && result.result ? result.result : "unknown response"
        }`,
      );
    }
  }
}

async function cleanupUploadedFiles(req) {
  await deleteCloudinaryAssets(req.uploadedAssets || []);
  req.uploadedAssets = [];
}

async function rollbackUploadedFiles(req, operationError) {
  if (typeof req.flash === "function") {
    req.flash("error", "The operation failed; uploaded files were rolled back.");
  }
  try {
    await cleanupUploadedFiles(req);
  } catch (cleanupError) {
    console.error("Uploaded file rollback failed:", cleanupError);
    throw new ExpressError(
      500,
      "The database operation failed and uploaded files could not be removed.",
    );
  }
  throw operationError;
}

function getCloudinaryAssets(record) {
  if (!record) return [];

  const assets = [];
  const imageFileNames =
    record.imageUrl && (record.imageUrl.fileName || record.imageUrl.filename);
  const fileNames = Array.isArray(imageFileNames)
    ? imageFileNames
    : [imageFileNames];

  for (const fileName of fileNames) {
    if (fileName) assets.push({ fileName, resourceType: "image" });
  }

  const pdfFileName =
    record.fileUrl && (record.fileUrl.fileName || record.fileUrl.filename);
  if (pdfFileName) assets.push({ fileName: pdfFileName, resourceType: "raw" });

  return assets;
}

function getUploadedImages(req) {
  const files = (req.files && req.files.imageUrl) || [];
  if (files.length === 0) return undefined;
  return {
    url: files.map((file) => file.url),
    fileName: files.map((file) => file.fileName),
  };
}

function getUploadedPdf(req) {
  const file = req.files && req.files.fileUrl && req.files.fileUrl[0];
  if (!file) return undefined;
  return { url: file.url, fileName: file.fileName };
}

module.exports = {
  MAX_IMAGE_SIZE,
  MAX_PDF_SIZE,
  isValidFileContent,
  upload,
  uploadCloudinary,
  deleteCloudinaryAssets,
  cleanupUploadedFiles,
  rollbackUploadedFiles,
  getCloudinaryAssets,
  getUploadedImages,
  getUploadedPdf,
};
