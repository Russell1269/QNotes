if (process.env.NODE_ENV != "production") {
  require("dotenv").config();
}

//core packages
const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const flash = require("@stz184/connect-flash");
const mongoose = require("mongoose");
const dns = require("node:dns");
const ejs = require("ejs");
const path = require("path");
const methodOverride = require("method-override");
const engine = require("ejs-mate");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
// const crypto = require("node:crypto");
const helmet = require("helmet");
const { helmetCSP } = require("./utils/helmetCSP");
//dns server configaration
dns.setServers(["8.8.8.8", "1.1.1.1"]);

//custom files
const ExpressError = require("./utils/ExpressError");
const passport = require("./utils/passportConfig");

//router
const question = require("./routers/question");
const answer = require("./routers/answer");
const department = require("./routers/department");
const auth = require("./routers/auth");
const report = require("./routers/report");
const adminRouter = require("./routers/admin");
const aiRouter = require("./routers/ai");
const departmentRouter = require("./routers/department");
//app-configaration
const app = express();
app.use(
  helmet({
    ...helmetCSP,
    strictTransportSecurity:
      process.env.NODE_ENV === "production"
        ? {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
          }
        : false,
  }),
);
const port = process.env.PORT || 8080;
const dbUrl = process.env.ATLAS_DB_URL;
const localUrl = "mongodb://127.0.0.1:27017/qnotes";
const databaseUrl = dbUrl || localUrl;

//temp
const Department = require("./models/Department");
const Subject = require("./models/subject");
const { index: questionIndex } = require("./controller/question");
const Question = require("./models/questionSchema");

app.engine("ejs", engine);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

//middleware
const {
  isLoggedIn,
  saveRedirectUrl,
  isProfileComplete,
  csrfProtection,
} = require("./utils/middleware");
const { find } = require("./models/user");
app.use(express.urlencoded({ extended: true })); //can not perse multipart/form-data, for that we need multer
app.use(express.json());
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser(process.env.SESSION_SECRECT));
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

//session-middleware
const sessionOption = {
  secret: process.env.SESSION_SECRECT,
  resave: false,
  saveUninitialized: false,
  cookie: {
    expires: Date.now() + 1000 * 60 * 60 * 24 * 3,
    maxAge: 1000 * 60 * 60 * 24 * 3,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  },
  store: MongoStore.create({
    mongoUrl: databaseUrl,
    crypto: {
      secret: process.env.SESSION_SECRECT,
    },
    ttl: 7 * 24 * 60 * 60,
  }),
};

app.use(session(sessionOption));
app.use(flash());

//passport-initiation
app.use(passport.initialize());
app.use(passport.session());
app.use(csrfProtection);

// app.use((req, res, next) => {
//   if (!req.session.csrfToken) {
//     req.session.csrfToken = crypto.randomBytes(32).toString("hex");
//   }
//   res.locals.csrfToken = req.session.csrfToken;

//   if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
//     const suppliedToken =
//       req.get("x-csrf-token") || req.body?.["_csrf"] || req.get("csrf-token");
//     const origin = req.get("origin");
//     const host = req.get("host");
//     let sameOrigin = false;
//     if (origin && host) {
//       try {
//         sameOrigin = new URL(origin).host === host;
//       } catch (_) {
//         sameOrigin = false;
//       }
//     }
//     if (
//       !sameOrigin &&
//       (typeof suppliedToken !== "string" ||
//         suppliedToken !== req.session.csrfToken)
//     ) {
//       return res.status(403).json({
//         success: false,
//         message: "Invalid CSRF token.",
//       });
//     }
//   }
//   next();
// });

//response and local variable
app.use((req, res, next) => {
  res.locals.successMsg = req.flash("success");
  res.locals.errorMsg = req.flash("error");
  res.locals.currentUser = req.user;
  next();
});

app.use(morgan("dev"));

//routes -handle
app.use("/", auth);
app.use("/ai", aiRouter);
app.use("/departments", department);
app.use("/question", isProfileComplete, question);
app.use("/report", report);
app.use("/admin", adminRouter);
app.use("/api", departmentRouter);
app.use("/question/:id/answer", answer);

//cornjobs
app.get("/api/execute-cron-task", (req, res) => {
  try {
    console.log(
      "Cron job running successfully at: ",
      new Date().toLocaleString(),
    );
    res.status(200).json({
      success: true,
      message: "Cron task executed successfully!",
    });
  } catch (error) {
    console.error("Cron job failed:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/", (req, res, next) => {
  res.render("UI_MAIN/rootRoute");
});

//terms and conditions
app.get("/terms-and-conditions", (req, res) => {
  res.render("UI_MAIN/termsAndConditions");
});

app.all(/(.*)/, (req, res, next) => {
  next(new ExpressError(404, "Page not found"));
});

//global error handler
app.use((err, req, res, next) => {
  let { status = 500, message = "Something went wrong" } = err;
  res.status(status).render("UI_MAIN/error", {
    status: status,
    message: message,
    err: err,
  });
});

async function main() {
  await mongoose.connect(databaseUrl);
}

main()
  .then(() => {
    console.log("Database Connected Successfully");
    app.listen(port, () => {
      console.log(`App is listening on port: ${port}`);
    });
  })
  .catch((err) => {
    console.error("Database connection failed:", err);
  });

module.exports = app;
