import { localDate } from "../shared";
export async function api(path, method = "GET", body) {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-ApplyTrack": "1" },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Request failed"), {
      status: response.status,
    });
  return data;
}
export function sample() {
  return [
    ["Linear", "Frontend Engineer", "Remote", "Applied"],
    ["Figma", "Product Engineer", "Bengaluru", "Interview"],
    ["Stripe", "Software Developer Intern", "Hyderabad", "Applied"],
    ["Notion", "Full Stack Developer", "Remote", "Offer"],
    ["Vercel", "Developer Experience Engineer", "Remote", "Interview"],
    ["Razorpay", "Backend Engineer", "Bengaluru", "Rejected"],
    ["Slack", "React Developer", "Pune", "Applied"],
    ["Zoho", "Web Developer", "Chennai", "Applied"],
  ].map(([company, role, location, stage], i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const next = new Date();
    next.setDate(next.getDate() + i);
    next.setHours(11, 30, 0, 0);
    return {
      _id: String(i),
      company,
      role,
      location,
      stage,
      applied: localDate(d),
      interview: stage === "Interview" ? next.toISOString() : null,
    };
  });
}
