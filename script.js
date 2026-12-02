// ---- Settings: fill these in when you have them ----
// FORM_ENDPOINT: a form service URL, e.g. "https://formspree.io/f/abcd1234".
//   Leave empty and the forms open the visitor's email app instead.
// BOOKING_URL: your calendar link, e.g. "https://calendly.com/fireflightsales/15min".
const FORM_ENDPOINT = "";
const BOOKING_URL = "";
const CONTACT_EMAIL = "hello@fireflightsales.com";

// This file runs on both pages (index.html and refer.html), so every part checks its elements exist.
const $id = (id) => document.getElementById(id);

// Footer year
if ($id("year")) $id("year").textContent = new Date().getFullYear();

// Nav border on scroll
const nav = document.querySelector(".nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const links = $id("nav-links");
toggle.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});
links.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    links.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }
});

// Booking link
const booking = $id("booking-link");
if (booking) {
  if (BOOKING_URL) {
    booking.href = BOOKING_URL;
    booking.target = "_blank";
    booking.rel = "noopener";
  } else {
    booking.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("15-minute call")}`;
  }
}

// Contact email links
document.querySelectorAll(".contact-email").forEach((a) => {
  a.href = `mailto:${CONTACT_EMAIL}`;
  a.textContent = CONTACT_EMAIL;
});

// ---- Referral links: ?ref=jane-doe ----
// A founder who arrives through someone's link has that name added to their report request.
const REF_KEY = "fireflight-ref";
const cleanRef = (s) => String(s || "").trim().replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").slice(0, 60);
let refName = cleanRef(String(new URLSearchParams(location.search).get("ref") || "").replace(/-/g, " "))
  .split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
try {
  if (refName) sessionStorage.setItem(REF_KEY, refName);
  else refName = sessionStorage.getItem(REF_KEY) || "";
} catch { /* storage blocked: keep what the URL gave us */ }

function restoreRef() {
  const input = $id("referred-by"), note = $id("ref-note");
  if (!input || !note) return;
  input.value = refName;
  note.hidden = !refName;
  note.textContent = refName ? `Referred by ${refName}: your first 2 meetings are free.` : "";
}
restoreRef();

// ---- Forms ----
// Both forms send to FORM_ENDPOINT. Without one, they open the visitor's email app instead.
// `fields` lists the required inputs, checked in order.
function setupForm(form, { fields, subject, sent, mailLines, invalidMsg }) {
  if (!form) return;
  const statusEl = form.querySelector(".form-status");
  const submitBtn = form.querySelector('button[type="submit"]');
  const setStatus = (msg, kind) => {
    statusEl.textContent = msg;
    statusEl.className = "form-status" + (kind ? " " + kind : "");
  };

  const validate = () => {
    let ok = true;
    for (const id of fields) {
      const input = form.elements[id];
      const valid = input.type === "checkbox"
        ? input.checked
        : input.value.trim() !== "" && (input.type !== "email" || input.checkValidity());
      input.closest(".field").classList.toggle("invalid", !valid);
      if (!valid && ok) { input.focus(); ok = false; }
    }
    return ok;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.elements._gotcha.value) return; // bot
    if (!validate()) { setStatus(invalidMsg, "err"); return; }

    const data = Object.fromEntries(new FormData(form));
    delete data._gotcha;

    if (!FORM_ENDPOINT) {
      const body = mailLines(data).join("\n");
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setStatus("Your email app should open with everything filled in. Just hit send.", "ok");
      return;
    }

    submitBtn.disabled = true;
    setStatus("Sending…");
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _subject: subject, ...data }),
      });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      restoreRef();
      setStatus(sent, "ok");
    } catch {
      setStatus(`Something went wrong. Email us at ${CONTACT_EMAIL} instead.`, "err");
    } finally {
      submitBtn.disabled = false;
    }
  });

  form.addEventListener("input", (e) => {
    const field = e.target.closest(".field");
    if (field) field.classList.remove("invalid");
  });
}

setupForm($id("report-form"), {
  fields: ["name", "email", "company"],
  subject: refName ? `Free buyer report request (referred by ${refName})` : "Free buyer report request",
  sent: "Thanks! We'll start on your report and email you soon.",
  invalidMsg: "Please fill in your name, a valid email and your website.",
  mailLines: (d) => [
    `Name: ${d.name}`, `Email: ${d.email}`, `Company: ${d.company}`, `Best customer: ${d.customer || "-"}`,
    ...(d.referred_by ? [`Referred by: ${d.referred_by}`] : []),
  ],
});

setupForm($id("refer-form"), {
  fields: ["referrer_name", "referrer_email", "contact_name", "contact_company", "they_know"],
  subject: "New referral",
  sent: "Thank you! We'll reach out to them and keep you posted.",
  invalidMsg: "Please fill in the required fields and tick the box.",
  mailLines: (d) => [
    `Referred by: ${d.referrer_name} (${d.referrer_email})`,
    `Already a client: ${d.is_client || "no"}`,
    `Their name: ${d.contact_name}`, `Their company: ${d.contact_company}`,
    `Their email or phone: ${d.contact_reach || "-"}`, `How they know them: ${d.relationship || "-"}`,
    `They know about the referral: yes`,
  ],
});

// ---- Referral link maker (refer.html) ----
// Links point at the homepage, where the referred founder asks for their free report.
const refWho = $id("ref-who");
if (refWho) {
  const home = location.protocol.startsWith("http")
    ? location.origin + location.pathname.replace(/refer(\.html)?$/, "")
    : "https://fireflightsales.com/";
  const out = $id("ref-out"), url = $id("ref-url"), copy = $id("ref-copy");
  refWho.addEventListener("input", () => {
    const slug = cleanRef(refWho.value).toLowerCase().replace(/[ .']+/g, "-").replace(/^-+|-+$/g, "");
    out.hidden = !slug;
    url.textContent = slug ? `${home}?ref=${encodeURIComponent(slug)}` : "";
    copy.textContent = "Copy link";
  });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(url.textContent);
      copy.textContent = "Copied!";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(url);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      copy.textContent = "Press Ctrl+C";
    }
  });
}
