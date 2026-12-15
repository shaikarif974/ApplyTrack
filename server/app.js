import express from "express";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Job, User } from "./models.js";
import { stages } from "../shared.js";

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}
function fields(body = {}) {
  const {
    company,
    role,
    location = "",
    stage,
    applied,
    interview,
    notes = "",
  } = body;
  if (
    ![company, role, location, notes].every((v) => typeof v === "string") ||
    !company.trim() ||
    !role.trim()
  )
    invalid("Enter company and role.");
  if (!stages.includes(stage)) invalid("Choose a valid status.");
  if (
    typeof applied !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(applied) ||
    isNaN(Date.parse(applied)) ||
    new Date(applied).toISOString().slice(0, 10) !== applied
  )
    invalid("Check the application date.");
  if (
    interview != null &&
    (typeof interview !== "string" ||
      isNaN(Date.parse(interview)) ||
      !interview.endsWith("Z"))
  )
    invalid("Check the interview time.");
  return {
    company: company.trim(),
    role: role.trim(),
    location: location.trim(),
    stage,
    applied,
    interview: stage === "Interview" ? interview || null : null,
    notes: notes.trim(),
  };
}

export function createApp(secret) {
  if (!secret || secret.length < 32) throw new Error("Missing session secret");
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }), cookieParser());
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("X-ApplyTrack") !== "1")
      return res.status(403).json({ error: "Missing request header." });
    next();
  });
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  app.post(
    ["/api/register", "/api/login"],
    rateLimit({
      windowMs: 900000,
      limit: 30,
      message: { error: "Try again in 15 minutes." },
    }),
    async (req, res) => {
      const { email, password } = req.body || {};
      if (
        typeof email !== "string" ||
        email.length > 254 ||
        !/^\S+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ||
        typeof password !== "string" ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
      )
        invalid(
          "Use a valid email and a password of 8–72 bytes (at least 8 characters).",
        );
      const address = email.trim().toLowerCase();
      const register = req.path === "/api/register";
      const user = register
        ? await User.create({
            email: address,
            hash: await bcrypt.hash(password, 12),
          })
        : await User.findOne({ email: address });
      if (!user || (!register && !(await bcrypt.compare(password, user.hash))))
        return res.status(401).json({ error: "Incorrect email or password." });
      res.cookie(
        "session",
        jwt.sign({ sub: user.id, email: address }, secret, { expiresIn: "8h" }),
        { ...cookie, maxAge: 8 * 3600000 },
      );
      res.status(register ? 201 : 200).json({ email: address });
    },
  );
  app.post("/api/logout", (_, res) =>
    res.clearCookie("session", cookie).sendStatus(204),
  );
  app.use("/api", (req, res, next) => {
    try {
      req.user = jwt.verify(req.cookies.session, secret, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({ error: "Please sign in again." });
    }
    next();
  });
  app.get("/api/jobs", async (req, res) =>
    res.json({
      email: req.user.email,
      jobs: await Job.find({ owner: req.user.sub }).sort({
        applied: -1,
        _id: -1,
      }),
    }),
  );
  app.post("/api/jobs", async (req, res) =>
    res
      .status(201)
      .json(await Job.create({ ...fields(req.body), owner: req.user.sub })),
  );
  app.route("/api/jobs/:id").put(change).delete(change);
  async function change(req, res) {
    if (!/^[a-f\d]{24}$/i.test(req.params.id))
      invalid("Invalid application ID.");
    const filter = { _id: req.params.id, owner: req.user.sub };
    const job =
      req.method === "DELETE"
        ? await Job.findOneAndDelete(filter)
        : await Job.findOneAndUpdate(filter, fields(req.body), {
            returnDocument: "after",
            runValidators: true,
          });
    if (!job) return res.status(404).json({ error: "Application not found." });
    res.json(job);
  }
  app.use("/api", (_, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err.code === 11000)
      return res.status(409).json({ error: "Email already registered." });
    if (err.name === "ValidationError" || err.type)
      return res
        .status(err.status === 413 ? 413 : 400)
        .json({ error: "Check the field lengths and request format." });
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error(err.name);
    res.status(500).json({ error: "Unable to process request. Please retry." });
  });
  return app;
}
