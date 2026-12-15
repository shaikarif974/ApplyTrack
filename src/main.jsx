import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  LogOut,
  Plus,
  Search,
  ChevronRight,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";
import Editor from "./Editor";
import { api, sample } from "./data";
import { stages } from "../shared";
import "./style.css";

function Brand() {
  return (
    <strong className="brand">
      <Layers />
      ApplyTrack
    </strong>
  );
}
function Auth({ enter, initialError }) {
  const [register, toggle] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(
        register ? "register" : "login",
        "POST",
        Object.fromEntries(new FormData(e.target)),
      );
      enter(await api("jobs"));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <main className="welcome">
      <section>
        <Brand />
        <h1>
          Your job search,
          <br />
          in one place.
        </h1>
        <p>
          Track applications, prepare for interviews and keep every offer in
          sight.
        </p>
        <button onClick={() => enter({ demo: true, jobs: sample() })}>
          Explore live demo <ArrowUpRight />
        </button>
      </section>
      <form onSubmit={submit}>
        <h2>{register ? "Create account" : "Sign in"}</h2>
        <label>
          Email
          <input type="email" required name="email" autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            placeholder="At least 8 characters"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {register ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => {
            toggle(!register);
            setError("");
          }}
        >
          {register
            ? "Already registered? Sign in"
            : "New here? Create account"}
        </button>
      </form>
    </main>
  );
}

function Summary({ jobs, edit }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const next = jobs
    .filter((j) => j.interview && Date.parse(j.interview) > now)
    .sort((a, b) => a.interview.localeCompare(b.interview))[0];
  const totals = stages.map((s) => jobs.filter((j) => j.stage === s).length);
  return (
    <section className="summary">
      <article>
        <div className="row">
          <h2>Application pipeline</h2>
          <span>{jobs.length} total</span>
        </div>
        <div className="bar">
          {stages.map((s, i) => (
            <i
              className={s}
              key={s}
              style={{ width: (totals[i] / (jobs.length || 1)) * 100 + "%" }}
            />
          ))}
        </div>
        <div className="row stats">
          {stages.map((s, i) => (
            <div key={s}>
              <b>{totals[i]}</b>
              <i className={s} />
              {s}
            </div>
          ))}
        </div>
      </article>
      <article className="next">
        <div className="row">
          <strong>
            <CalendarDays /> Next interview
          </strong>
          {next && (
            <button aria-label="Open interview" onClick={() => edit(next)}>
              <ArrowUpRight />
            </button>
          )}
        </div>
        <h2>{next ? next.company : "Nothing scheduled"}</h2>
        <div>{next ? next.role : "Choose Interview to set a reminder."}</div>
        {next && (
          <p>
            {new Date(next.interview).toLocaleString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        )}
      </article>
    </section>
  );
}

function Dashboard({ session, exit }) {
  const { demo, email } = session;
  const [jobs, setJobs] = useState(session.jobs);
  const [query, search] = useState("");
  const [stage, filter] = useState("");
  const [sort, order] = useState("Newest");
  const [editing, edit] = useState(null);
  const [error, setError] = useState("");
  const rows = jobs
    .filter(
      (j) =>
        (!stage || j.stage === stage) &&
        [j.company, j.role, j.location]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Company"
        ? a.company.localeCompare(b.company)
        : a.applied.localeCompare(b.applied) * (sort === "Newest" ? -1 : 1),
    );
  async function save(job, remove) {
    const id = job._id;
    if (!job.company.trim() || !job.role.trim())
      throw new Error("Enter company and role.");
    try {
      const result = demo
        ? { ...job, _id: id || crypto.randomUUID() }
        : await api(
            "jobs" + (id ? "/" + id : ""),
            remove ? "DELETE" : id ? "PUT" : "POST",
            remove ? undefined : job,
          );
      setJobs(
        remove
          ? jobs.filter((j) => j._id !== id)
          : id
            ? jobs.map((j) => (j._id === id ? result : j))
            : [result, ...jobs],
      );
      edit(null);
      if (!remove) {
        search("");
        filter("");
      }
    } catch (err) {
      if (err.status === 401) exit(err.message);
      else throw err;
    }
  }
  async function logout() {
    try {
      if (!demo) await api("logout", "POST");
      exit("");
    } catch {
      setError("Sign out failed. Try again.");
    }
  }
  return (
    <>
      <header>
        <div className="row">
          <Brand />
          <div className="account">
            {demo ? "Demo · Changes reset on exit" : email}
            <button aria-label="Sign out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        <div className="row title">
          <h1>Overview</h1>
          <button className="primary" onClick={() => edit({})}>
            <Plus />
            Add application
          </button>
        </div>
        <Summary jobs={jobs} edit={edit} />
        <section className="panel">
          <div className="row tools">
            <h2>Applications</h2>
            <div className="controls">
              <label className="search">
                <Search />
                <input
                  aria-label="Search"
                  placeholder="Search applications"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter status"
                value={stage}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All statuses</option>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                <option>Newest</option>
                <option>Oldest</option>
                <option>Company</option>
              </select>
            </div>
          </div>
          <div className="grid heading">
            <span>Company</span>
            <span>Position</span>
            <span>Status</span>
            <span>Applied on</span>
          </div>
          {rows.map((j) => (
            <button className="grid job" key={j._id} onClick={() => edit(j)}>
              <strong>
                <em style={{ "--h": (j.company.charCodeAt(0) * 43) % 360 }}>
                  {j.company[0].toUpperCase()}
                </em>
                {j.company}
              </strong>
              <span>
                {j.role}
                <small>{j.location}</small>
              </span>
              <span className={"badge " + j.stage}>
                <i />
                {j.stage}
              </span>
              <time>
                {new Date(j.applied + "T12:00").toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
              <ChevronRight />
            </button>
          ))}
          {!rows.length && (
            <p className="empty">
              {jobs.length
                ? "No matches. Try another search or status."
                : "Add your first application to start tracking."}
            </p>
          )}
        </section>
      </main>
      {editing && <Editor job={editing} save={save} close={() => edit(null)} />}
    </>
  );
}
function App() {
  const [session, set] = useState();
  const [error, setError] = useState("");
  function exit(message) {
    setError(message);
    set(null);
  }
  useEffect(() => {
    api("jobs")
      .then(set)
      .catch((e) =>
        exit(
          e.status === 401
            ? ""
            : "Server unavailable. Try again or explore the demo.",
        ),
      );
  }, []);
  if (session === undefined) return <main>Loading…</main>;
  return session ? (
    <Dashboard session={session} exit={exit} />
  ) : (
    <Auth enter={set} initialError={error} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
