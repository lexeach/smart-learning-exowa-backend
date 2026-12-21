require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const seedAdmin = require("./utils/seedAdmin");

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


const app = express();
connectDB();

setTimeout(async () => {
  try {
    await seedAdmin();
  } catch (err) {
    console.error("Seed Admin Error:", err);
  }
}, 3000);

// Enable CORS for all origins and methods
// app.use(cors());
//# this is for production
const allowedOrigins =
  [
    "https://user.exowa.click",
    "https://test.exowa.click",
    "https://heartfelt-dolphin-732aa6.netlify.app",
    "https://exowa-school-demo.netlify.app",
    "https://svn.exowa.click",
  "https://auto-paper.netlify.app", // Deployed host
  "http://localhost:5173", // Local development
  "https://exowa-test.netlify.app", // Local development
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

// autowakeup freen render server after 14 minits
const https = require('https');

//const RENDER_URL = process.env.RENDER_URL || 'https://school-demo-backend-forked.onrender.com';

const RENDER_URL = process.env.RENDER_URL || 'https://school-demo-backend-forked-new.onrender.com';
const PING_INTERVAL = 14 * 60 * 1000; // 14 minutes in milliseconds

setInterval(() => {
    https.get(RENDER_URL, (res) => {
        console.log(`Self-ping response status: ${res.statusCode}`);
    }).on('error', (err) => {
        console.error('Self-ping failed:', err.message);
    });
}, PING_INTERVAL);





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


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
