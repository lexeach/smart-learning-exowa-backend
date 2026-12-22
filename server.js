require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const seedAdmin = require("./utils/seedAdmin");
const seedAdminPassword = require("./utils/seedAdminPassword");

const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");

const connectDB = require("./config/db");
const userRoutes = require("./routes/user.routes");
const paperRoutes = require("./routes/paper.routes");
const childRoutes = require("./routes/child.routes");
const subjectRoutes = require("./routes/subject.routes");
const syllabusRoutes = require("./routes/syllabus.routes");
const learningVerificationRoutes = require("./routes/learningVerification.route");
const r3FactorRoutes = require("./routes/r3Factor.routes");
const youtubeRoutes = require("./routes/youtube.routes");
const pdfRoutes = require("./routes/pdf.routes");
const chapterCompletionRoutes = require("./routes/chapterCompletion.routes");
const hierarchyRoutes = require("./routes/hierarchy.routes");


const app = express();

// Enable CORS for all origins and methods
// app.use(cors());
//# this is for production
const defaultAllowedOrigins = [
  "https://user.exowa.click",
  "https://test.exowa.click",
  "https://heartfelt-dolphin-732aa6.netlify.app",
  "https://exowa-school-demo.netlify.app",
  "https://svn.exowa.click",
  "https://auto-paper.netlify.app",
  "http://localhost:5173",
  "https://smart-learning-exowa.netlify.app",
  "https://exowa-test.netlify.app",
];
const allowedOrigins = [
  ...defaultAllowedOrigins,
  ...(process.env.FRONTEND_URLS || "").split(",").map((value) => value.trim()).filter(Boolean),
];
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like mobile apps or Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"], // Allow all methods
    credentials: true, // Allow credentials (cookies, authorization headers, etc.)
  })
);
// app.use(cors({
//   origin: 'https://auto-paper.netlify.app', // Allow the specified host
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'], // Allow all methods
//   credentials: true, // Allow credentials (cookies, authorization headers, etc.)
// }));

// Swagger Configuration
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Question API",
      version: "1.0.0",
      description: "API for managing users and papers",
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3000}`,
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ["./routes/*.js"], // Adjust path based on your project structure
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// Optional keep-alive ping. Disabled by default so a fresh school deployment
// never pings the previous shared backend by accident.
if (process.env.RENDER_URL) {
  const https = require("https");
  const PING_INTERVAL = 14 * 60 * 1000;
  setInterval(() => {
    https.get(process.env.RENDER_URL, (res) => {
      console.log(`Self-ping response status: ${res.statusCode}`);
      res.resume();
    }).on("error", (err) => console.error("Self-ping failed:", err.message));
  }, PING_INTERVAL);
}


// Middleware
app.use(bodyParser.json());
app.use("/api/users", userRoutes);
app.use("/api/papers", paperRoutes);
app.use("/api/children", childRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/syllabuses", syllabusRoutes);
app.use("/api/learning-verification",learningVerificationRoutes);
app.use("/api/r3", r3FactorRoutes);
app.use("/api/youtube", youtubeRoutes);
app.use("/api/pdf", pdfRoutes);
app.use("/api/learning-cycle", chapterCompletionRoutes);
app.use("/api/hierarchy", hierarchyRoutes);


const PORT = process.env.PORT || 3000;

// Connect first, create the initial admin second, and only then accept requests.
// This avoids the old fixed-delay race where seeding could run before MongoDB was ready.
const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must be set in backend/.env and contain at least 32 characters.");
    }
    await connectDB();

    // One-time Phase 5 migration for Render Free (no Shell required).
    // Set RUN_LEARNING_CYCLE_INDEX_MIGRATION=true in Render Environment,
    // deploy once, then set it back to false after the success log.
    if (process.env.RUN_LEARNING_CYCLE_INDEX_MIGRATION === "true") {
      const migrateLearningCycleTeacherIndex = require("./utils/migrateLearningCycleTeacherIndex");
      await migrateLearningCycleTeacherIndex();
    }

    await seedAdmin();

    // Idempotent backfill: connect already-existing children to eligible
    // teachers after deployments. This fixes accounts created before the
    // automatic matching triggers were installed. Rejected/suspended/ended
    // links are never reactivated by the matcher.
    try {
      const result = await require("./utils/autoTeacherMatcher").autoMatchAllChildren();
      console.log(`[autoTeacherMatcher] Startup reconciliation complete: ${result.created} created, ${result.updated} updated.`);
    } catch (matchError) {
      console.error("[autoTeacherMatcher] Startup reconciliation failed:", matchError);
    }

    // Temporary one-time reset: runs only when RESET_ADMIN_PASSWORD=true.
    // Turn the flag off in Render immediately after the success log appears.
    await seedAdminPassword();

    app.listen(PORT, () => console.log(`Exowa API server running on port ${PORT}`));
  } catch (error) {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
