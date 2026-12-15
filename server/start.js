import mongoose from "mongoose";
import { createApp } from "./app.js";
import { User, Job } from "./models.js";
try {
  const app = createApp(process.env.JWT_SECRET);
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 6000,
  });
  await Promise.all([User.init(), Job.init()]);
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () =>
    console.log("ApplyTrack running at http://localhost:" + port),
  );
} catch (error) {
  console.error(
    "Startup failed. Check JWT_SECRET (32+ characters), MONGODB_URI and MongoDB availability.",
    error.name,
  );
  process.exit(1);
}
