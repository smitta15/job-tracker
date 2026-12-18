/**
 * Self-verification test suite for Job Application Tracker API.
 * Uses native Node 18+ fetch, zero dependencies.
 */

const BASE_URL = process.env.API_BASE_URL || "http://localhost:4000/api";
const API_TEST_EMAIL = process.env.API_TEST_EMAIL;
const API_TEST_PASSWORD = process.env.API_TEST_PASSWORD;

const JOB_STATUSES = [
  "NEW",
  "APPLIED",
  "ONLINE_ASSIGNMENT",
  "INTERVIEW",
  "HR_ROUND",
  "SELECTED",
  "REJECTED",
];

const DEFAULT_SKILLS = ["React", "Python", "Node", "JavaScript", "Angular"];

let passedCount = 0;
let failedCount = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    Error: ${err.message}`);
    failedCount++;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || "Assertion failed");
  }
}

async function verify() {
  console.log(`\n========================================`);
  console.log(`Starting Job Tracker API Verification Suite`);
  console.log(`Target: ${BASE_URL}`);
  console.log(`========================================\n`);

  let originalSettings = null;
  if (!API_TEST_EMAIL || !API_TEST_PASSWORD) {
    throw new Error("Set API_TEST_EMAIL and API_TEST_PASSWORD to an existing test account before running verification.");
  }

  const unauthenticatedResponse = await fetch(`${BASE_URL}/jobs`);
  assert(unauthenticatedResponse.status === 401, "Protected job routes must reject unauthenticated requests");
  const loginResponse = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: API_TEST_EMAIL, password: API_TEST_PASSWORD }),
  });
  const loginBody = await loginResponse.json();
  assert(loginResponse.status === 200, `Test account login failed: ${loginBody.message || loginResponse.status}`);
  const sessionCookie = loginResponse.headers.get("set-cookie")?.split(";")[0];
  assert(sessionCookie, "Login response did not set a session cookie");
  const unauthenticatedFetch = globalThis.fetch;
  globalThis.fetch = (input, init = {}) => {
    const headers = new Headers(init.headers);
    headers.set("Cookie", sessionCookie);
    return unauthenticatedFetch(input, { ...init, headers });
  };
  await runTest("Protected API rejects unauthenticated access", async () => {
    const res = await unauthenticatedFetch(`${BASE_URL}/jobs`);
    assert(res.status === 401, `Expected 401 without a session cookie, got ${res.status}`);
  });

  // 1. GET /health
  await runTest("GET /health returns 200 with status 'ok'", async () => {
    const res = await fetch(`${BASE_URL}/health`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(json.data && json.data.status === "ok", "Expected data.status to be 'ok'");
    assert(typeof json.data.provider === "string", "Expected provider name string");
  });

  // 2. GET /settings
  await runTest("GET /settings returns non-empty role, location, and skills array", async () => {
    const res = await fetch(`${BASE_URL}/settings`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(typeof json.data.role === "string" && json.data.role.length > 0, "Role must be non-empty string");
    assert(typeof json.data.location === "string" && json.data.location.length > 0, "Location must be non-empty string");
    assert(Array.isArray(json.data.skills) && json.data.skills.length > 0, "Skills must be non-empty array");
    originalSettings = json.data;
  });

  // 3. GET /skills
  await runTest("GET /skills returns array containing default skills", async () => {
    const res = await fetch(`${BASE_URL}/skills`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(Array.isArray(json.data.skills), "Expected skills array");
    for (const s of DEFAULT_SKILLS) {
      assert(
        json.data.skills.some((sk) => sk.toLowerCase() === s.toLowerCase()),
        `Expected default skill "${s}" in list`
      );
    }
  });

  // 4. POST /skills with { skill: "TestSkill" }
  await runTest("POST /skills adds new skill", async () => {
    const res = await fetch(`${BASE_URL}/skills`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill: "TestSkill" }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(json.data.skills.includes("TestSkill"), "Expected 'TestSkill' in returned array");
  });

  // 5. POST /skills with { skill: "testskill" } -> 400
  await runTest("POST /skills rejects duplicate skill case-insensitively with 400", async () => {
    const res = await fetch(`${BASE_URL}/skills`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill: "testskill" }),
    });
    assert(res.status === 400, `Expected 400 for duplicate skill, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 6. POST /skills with { skill: "" } -> 400
  await runTest("POST /skills rejects empty skill with 400", async () => {
    const res = await fetch(`${BASE_URL}/skills`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill: "   " }),
    });
    assert(res.status === 400, `Expected 400 for empty skill, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 7. DELETE /skills/TestSkill
  await runTest("DELETE /skills/TestSkill removes skill", async () => {
    const res = await fetch(`${BASE_URL}/skills/TestSkill`, {
      method: "DELETE",
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(!json.data.skills.includes("TestSkill"), "TestSkill should be removed");
  });

  // 8. DELETE /skills/NotARealSkill -> 404
  await runTest("DELETE /skills/NotARealSkill returns 404", async () => {
    const res = await fetch(`${BASE_URL}/skills/NotARealSkill`, {
      method: "DELETE",
    });
    assert(res.status === 404, `Expected 404, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 9. POST /settings with valid role and location
  await runTest("POST /settings updates settings and echoes data", async () => {
    const res = await fetch(`${BASE_URL}/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "Full Stack Developer",
        location: "India",
        experienceYears: 4,
        education: "Bachelor's degree",
        employmentType: "full_time",
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(json.data.role === "Full Stack Developer", "Role mismatch");
    assert(json.data.location === "India", "Location mismatch");
    assert(json.data.experienceYears === 4, "Experience preference mismatch");
    assert(json.data.education === "Bachelor's degree", "Education preference mismatch");
    assert(json.data.employmentType === "full_time", "Employment preference mismatch");

    // Restore original settings
    if (originalSettings) {
      await fetch(`${BASE_URL}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: originalSettings.role,
          location: originalSettings.location,
          skills: originalSettings.skills,
          experienceYears: originalSettings.experienceYears ?? null,
          education: originalSettings.education || "",
          employmentType: originalSettings.employmentType || "",
        }),
      });
    }
  });

  // 10. POST /settings with empty role -> 400
  await runTest("POST /settings rejects empty role with 400", async () => {
    const res = await fetch(`${BASE_URL}/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "",
        location: "India",
      }),
    });
    assert(res.status === 400, `Expected 400 for empty role, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 11. GET /jobs
  let sampleJob = null;
  await runTest("GET /jobs returns array with scoring fields", async () => {
    const res = await fetch(`${BASE_URL}/jobs`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(Array.isArray(json.data), "Expected data array");
    if (json.data.length > 0) {
      sampleJob = json.data[0];
      assert(typeof sampleJob.matchScore === "number", "Job must have matchScore");
      assert(Array.isArray(sampleJob.matchedSkills), "Job must have matchedSkills array");
      assert(Array.isArray(sampleJob.missingSkills), "Job must have missingSkills array");
      assert(typeof sampleJob.provider === "string" && sampleJob.provider !== "mock", "Job must identify a real provider");
      assert(typeof sampleJob.providerJobId === "string" && sampleJob.providerJobId.length > 0, "Job must retain provider's original ID");
      assert(/^https?:\/\//.test(sampleJob.jobUrl), "Job must retain a valid source posting URL");
      assert(
        !sampleJob.externalApplicationUrl || /^https?:\/\//.test(sampleJob.externalApplicationUrl),
        "Application URL must be a genuine HTTP(S) URL or empty"
      );
    }
  });

  // 12. GET /jobs?sort=recommended
  await runTest("GET /jobs?sort=recommended returns non-increasing matchScore ordering", async () => {
    const res = await fetch(`${BASE_URL}/jobs?sort=recommended`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    assert(Array.isArray(json.data), "Expected array");
    for (let i = 0; i < json.data.length - 1; i++) {
      assert(
        json.data[i].matchScore >= json.data[i + 1].matchScore,
        `Expected non-increasing match scores: ${json.data[i].matchScore} < ${json.data[i + 1].matchScore}`
      );
    }
  });

  // 13. GET /jobs?search=engineer and ?skill=React
  await runTest("GET /jobs with search and skill query params return 200 arrays", async () => {
    const resSearch = await fetch(`${BASE_URL}/jobs?search=engineer`);
    assert(resSearch.status === 200, `Expected 200, got ${resSearch.status}`);
    const jsonSearch = await resSearch.json();
    assert(Array.isArray(jsonSearch.data), "Expected array for search query");

    const resSkill = await fetch(`${BASE_URL}/jobs?skill=React`);
    assert(resSkill.status === 200, `Expected 200, got ${resSkill.status}`);
    const jsonSkill = await resSkill.json();
    assert(Array.isArray(jsonSkill.data), "Expected array for skill query");
  });

  // 14. GET /jobs/stats
  await runTest("GET /jobs/stats returns all JOB_STATUSES keys", async () => {
    const res = await fetch(`${BASE_URL}/jobs/stats`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const json = await res.json();
    assert(json.success === true, "Expected success: true");
    for (const status of JOB_STATUSES) {
      assert(typeof json.data[status] === "number", `Expected number for status "${status}"`);
    }
  });

  // 15. PATCH /jobs/:id/status if a job exists
  if (sampleJob) {
    await runTest("PATCH /jobs/:id/status updates status and tracks history", async () => {
      const originalStatus = sampleJob.status;
      const initialHistoryLength = sampleJob.statusHistory ? sampleJob.statusHistory.length : 0;

      const res = await fetch(`${BASE_URL}/jobs/${sampleJob._id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APPLIED", note: "Verification test note" }),
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const json = await res.json();
      assert(json.success === true, "Expected success: true");
      assert(json.data.status === "APPLIED", "Status should be APPLIED");
      assert(json.data.statusHistory.length === initialHistoryLength + 1, "statusHistory should have grown by 1");

      // Restore
      await fetch(`${BASE_URL}/jobs/${sampleJob._id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: originalStatus, note: "Restored status" }),
      });
    });

    await runTest("PATCH /jobs/:id persists application notes and date", async () => {
      const originalNotes = sampleJob.notes || "";
      const originalAppliedAt = sampleJob.appliedAt || null;
      const applicationDate = new Date().toISOString();
      const res = await fetch(`${BASE_URL}/jobs/${sampleJob._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Verification application note", appliedAt: applicationDate }),
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);

      const readBack = await fetch(`${BASE_URL}/jobs/${sampleJob._id}`);
      const saved = await readBack.json();
      assert(saved.data.notes === "Verification application note", "Application notes were not persisted");
      assert(
        new Date(saved.data.appliedAt).toISOString() === applicationDate,
        "Application date was not persisted"
      );

      await fetch(`${BASE_URL}/jobs/${sampleJob._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: originalNotes, appliedAt: originalAppliedAt }),
      });
    });

    await runTest("PATCH /jobs/:id rejects malformed application dates", async () => {
      const res = await fetch(`${BASE_URL}/jobs/${sampleJob._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appliedAt: "not-a-date" }),
      });
      assert(res.status === 400, `Expected 400, got ${res.status}`);
      const json = await res.json();
      assert(json.success === false, "Expected success: false");
    });
  } else {
    console.log("  - Skipped status update test (no jobs in DB yet)");
  }

  // 16. PATCH /jobs/:id/status with status: "BANANA" -> 400
  await runTest("PATCH /jobs/:id/status rejects invalid status with 400", async () => {
    const testId = sampleJob ? sampleJob._id : "507f1f77bcf86cd799439011";
    const res = await fetch(`${BASE_URL}/jobs/${testId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "BANANA" }),
    });
    assert(res.status === 400, `Expected 400, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 17. GET /jobs/not-a-valid-id -> 400, not 500
  await runTest("GET /jobs/not-a-valid-id returns 400 (not 500)", async () => {
    const res = await fetch(`${BASE_URL}/jobs/not-a-valid-id`);
    assert(res.status === 400, `Expected 400 for invalid ObjectId, got ${res.status}`);
    const json = await res.json();
    assert(json.success === false, "Expected success: false");
  });

  // 18. Origin header test
  await runTest("CORS returns Access-Control-Allow-Origin header for allowed origin", async () => {
    const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
    const res = await fetch(`${BASE_URL}/health`, {
      headers: { Origin: allowedOrigin },
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const acao = res.headers.get("access-control-allow-origin");
    assert(
      acao === allowedOrigin,
      `Expected Access-Control-Allow-Origin: ${allowedOrigin}, got "${acao}"`
    );
  });

  console.log(`\n========================================`);
  console.log(`Verification Summary: ${passedCount} Passed, ${failedCount} Failed`);
  console.log(`========================================\n`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

verify().catch((err) => {
  console.error("Verification suite fatal error:", err);
  process.exit(1);
});
