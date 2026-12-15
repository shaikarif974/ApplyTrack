import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import request from "supertest";
import { createApp } from "../server/app.js";
import { User, Job } from "../server/models.js";
let db;
const app = createApp("test-only-secret".repeat(3));
const agent = () => request.agent(app).set("X-ApplyTrack", "1");
const credentials = { email: "test@example.org", password: "test-password" };
const job = {
  company: "Orbit",
  role: "Engineer",
  applied: "2026-02-28",
  stage: "Applied",
};
before(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await User.init();
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
test("Authentication, password hashing and logout", async () => {
  const a = agent();
  await a.get("/api/jobs").expect(401);
  await a.post("/api/register").send(credentials).expect(201);
  assert.notEqual((await User.findOne()).hash, credentials.password);
  await a.post("/api/register").send(credentials).expect(409);
  await a.post("/api/logout").expect(204);
  await a.get("/api/jobs").expect(401);
  await a
    .post("/api/login")
    .send({ ...credentials, password: "bad-password" })
    .expect(401);
  await a.post("/api/login").send(credentials).expect(200);
});
test("Reject invalid fields and missing custom header", async () => {
  const a = agent();
  await request(app).post("/api/register").send(credentials).expect(403);
  await a
    .post("/api/register")
    .send({ ...credentials, email: "fields@example.org" })
    .expect(201);
  for (const bad of [
    { company: " " },
    { role: 42 },
    { stage: "Invalid" },
    { applied: "2026-02-30" },
    { notes: "a".repeat(2001) },
  ])
    await a
      .post("/api/jobs")
      .send({ ...job, ...bad })
      .expect(400);
  assert.equal((await a.get("/api/jobs")).body.jobs.length, 0);
});
test("CRUD persists dates and enforces ownership", async () => {
  const a = agent(),
    b = agent();
  for (const [i, client] of [a, b].entries())
    await client
      .post("/api/register")
      .send({ ...credentials, email: i + "@example.org" })
      .expect(201);
  const { body } = await a
    .post("/api/jobs")
    .send({ ...job, owner: "fake" })
    .expect(201);
  const path = "/api/jobs/" + body._id;
  assert.equal((await b.get("/api/jobs")).body.jobs.length, 0);
  await b.put(path).send(job).expect(404);
  await b.delete(path).expect(404);
  const interview = "2027-01-10T05:00:00.000Z";
  await a
    .put(path)
    .send({ ...job, stage: "Interview", interview })
    .expect(200);
  assert.equal(
    (await Job.findById(body._id)).interview.toISOString(),
    interview,
  );
  assert.equal((await a.get("/api/jobs")).body.jobs[0].stage, "Interview");
  await a
    .put(path)
    .send({ ...job, stage: "Offer", interview })
    .expect(200)
    .expect(({ body }) => assert.equal(body.interview, null));
  assert.equal((await Job.findById(body._id)).interview, null);
  await a.delete(path).expect(200);
  assert.equal(await Job.countDocuments(), 0);
});
