// ---- Settings: fill these in when you have them ----
// FORM_ENDPOINT: a form service URL, e.g. "https://formspree.io/f/abcd1234".
//   Leave empty and the form opens the visitor's email app instead.
// BOOKING_URL: your calendar link, e.g. "https://calendly.com/fireflightsales/15min".
const FORM_ENDPOINT = "";
const BOOKING_URL = "";
const CONTACT_EMAIL = "hello@fireflightsales.com";

// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Nav border on scroll
const nav = document.querySelector(".nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const links = document.getElementById("nav-links");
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
const booking = document.getElementById("booking-link");
if (BOOKING_URL) {
  booking.href = BOOKING_URL;
  booking.target = "_blank";
  booking.rel = "noopener";
} else {
  booking.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("15-minute call")}`;
}

// Report form
const form = document.getElementById("report-form");
const statusEl = form.querySelector(".form-status");
const submitBtn = form.querySelector('button[type="submit"]');

const setStatus = (msg, kind) => {
  statusEl.textContent = msg;
  statusEl.className = "form-status" + (kind ? " " + kind : "");
};

const validate = () => {
  let ok = true;
  for (const id of ["name", "email", "company"]) {
    const input = form.elements[id];
    const valid = input.value.trim() !== "" && (id !== "email" || input.checkValidity());
    input.closest(".field").classList.toggle("invalid", !valid);
    if (!valid && ok) { input.focus(); ok = false; }
  }
  return ok;
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (form.elements._gotcha.value) return; // bot
  if (!validate()) {
    setStatus("Please fill in your name, a valid email and your website.", "err");
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  delete data._gotcha;

  if (!FORM_ENDPOINT) {
    const body = `Name: ${data.name}\nEmail: ${data.email}\nCompany: ${data.company}\nBest customer: ${data.customer || "-"}`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Free buyer report request")}&body=${encodeURIComponent(body)}`;
    setStatus("Your email app should open with the request filled in. Just hit send.", "ok");
    return;
  }

  submitBtn.disabled = true;
  setStatus("Sending…");
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(res.status);
    form.reset();
    setStatus("Thanks! We'll start on your report and email you soon.", "ok");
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
