import React, { useRef, useEffect, useState } from "react";
import { X, Trash2 } from "lucide-react";
import { stages, localDate } from "../shared";
function localTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return localDate(d) + "T" + d.toTimeString().slice(0, 5);
}
export default function Editor({ job, close, save }) {
  const dialog = useRef();
  const [stage, setStage] = useState(job.stage || stages[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e, remove = false) {
    e.preventDefault();
    if (remove && !confirm("Delete this application permanently?")) return;
    setBusy(true);
    try {
      const data = Object.fromEntries(
        new FormData(dialog.current.querySelector("form")),
      );
      data.interview = data.interview
        ? new Date(data.interview).toISOString()
        : null;
      await save({ ...data, _id: job._id }, remove);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
      aria-label="Application details"
    >
      <form onSubmit={submit}>
        <div className="row">
          <h2>{job._id ? "Edit" : "Add"} application</h2>
          <button
            type="button"
            disabled={busy}
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        <label>
          Company
          <input
            required
            name="company"
            maxLength={80}
            defaultValue={job.company}
          />
        </label>
        <label>
          Job title
          <input required name="role" maxLength={100} defaultValue={job.role} />
        </label>
        <label>
          Location
          <input name="location" maxLength={100} defaultValue={job.location} />
        </label>
        <div className="row">
          <label>
            Status
            <select
              name="stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Applied on
            <input
              required
              type="date"
              name="applied"
              defaultValue={job.applied || localDate()}
            />
          </label>
        </div>
        {stage === "Interview" && (
          <label>
            Interview (local time)
            <input
              name="interview"
              type="datetime-local"
              defaultValue={localTime(job.interview)}
            />
          </label>
        )}
        <label>
          Notes
          <textarea name="notes" maxLength={2000} defaultValue={job.notes} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          {job._id && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={(e) => submit(e, true)}
            >
              <Trash2 /> Delete
            </button>
          )}
          <button className="primary" disabled={busy}>
            Save application
          </button>
        </div>
      </form>
    </dialog>
  );
}
