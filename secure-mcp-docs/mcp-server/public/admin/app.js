const tokenInput = document.getElementById("token");
const sessionInput = document.getElementById("sessionId");
const mtlsInput = document.getElementById("mtlsVerified");

const queryInput = document.getElementById("query");
const resultsEl = document.getElementById("results");
const ingestOutputEl = document.getElementById("ingestOutput");
const healthOutputEl = document.getElementById("healthOutput");

const saveAuthBtn = document.getElementById("saveAuth");
const runSearchBtn = document.getElementById("runSearch");
const runIngestBtn = document.getElementById("runIngestAll");
const refreshHealthBtn = document.getElementById("refreshHealth");

const tabs = Array.from(document.querySelectorAll(".tab"));
const panels = Array.from(document.querySelectorAll(".tab-panel"));

function loadAuth() {
  tokenInput.value = localStorage.getItem("secureMcp.token") || "";
  sessionInput.value = localStorage.getItem("secureMcp.session") || "session-123";
  mtlsInput.checked = (localStorage.getItem("secureMcp.mtls") || "true") === "true";
}

function saveAuth() {
  localStorage.setItem("secureMcp.token", tokenInput.value.trim());
  localStorage.setItem("secureMcp.session", sessionInput.value.trim());
  localStorage.setItem("secureMcp.mtls", String(mtlsInput.checked));
}

function authHeaders() {
  const token = tokenInput.value.trim();
  const session = sessionInput.value.trim();
  const headers = {
    "content-type": "application/json",
    "x-session-id": session,
  };

  if (token) headers["authorization"] = `Bearer ${token}`;
  if (mtlsInput.checked) headers["x-client-cert-verified"] = "true";
  return headers;
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = { error: "non-json response" };
  }

  if (!response.ok) {
    throw new Error(payload.error || `request failed (${response.status})`);
  }

  return payload;
}

function setTab(target) {
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === target));
  panels.forEach((panel) => panel.classList.toggle("active", panel.id === target));
}

function renderResults(results) {
  if (!results.length) {
    resultsEl.innerHTML = "<div class='result-item'>No matches found for this query.</div>";
    return;
  }

  resultsEl.innerHTML = results
    .map(
      (item) => `
        <article class="result-item">
          <div class="result-meta">${item.source} | ${item.product} | ${item.category} | trust=${item.trust_score}</div>
          <div>${item.content}</div>
          <div class="result-meta">URI: <code>${item.uri}</code></div>
        </article>
      `,
    )
    .join("");
}

async function runSearch() {
  const query = queryInput.value.trim();
  if (!query) return;
  resultsEl.innerHTML = "<div class='result-item'>Searching...</div>";

  try {
    const payload = await requestJson("/admin/api/search", {
      method: "POST",
      body: JSON.stringify({ query }),
    });
    renderResults(payload.results || []);
  } catch (error) {
    resultsEl.innerHTML = `<div class='result-item error'>${error.message}</div>`;
  }
}

async function runIngestAll() {
  ingestOutputEl.textContent = "Ingestion job started...";
  try {
    const payload = await requestJson("/admin/api/ingest-all", { method: "POST", body: "{}" });
    ingestOutputEl.textContent = JSON.stringify(payload.status, null, 2);
  } catch (error) {
    ingestOutputEl.textContent = `Error: ${error.message}`;
    ingestOutputEl.classList.add("error");
  }
}

async function refreshHealth() {
  healthOutputEl.textContent = "Loading health...";
  try {
    const payload = await requestJson("/admin/api/health", { method: "GET" });
    healthOutputEl.textContent = JSON.stringify(payload, null, 2);
    healthOutputEl.classList.remove("error");
  } catch (error) {
    healthOutputEl.textContent = `Error: ${error.message}`;
    healthOutputEl.classList.add("error");
  }
}

saveAuthBtn.addEventListener("click", saveAuth);
runSearchBtn.addEventListener("click", runSearch);
runIngestBtn.addEventListener("click", runIngestAll);
refreshHealthBtn.addEventListener("click", refreshHealth);

tabs.forEach((tab) => {
  tab.addEventListener("click", () => setTab(tab.dataset.tab));
});

queryInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") runSearch();
});

loadAuth();
refreshHealth();
