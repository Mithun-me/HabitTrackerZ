const { describe, it } = require("node:test");
const assert = require("node:assert");
const http = require("http");

const BASE_URL = "http://localhost:3000";

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      headers: { "Content-Type": "application/json" },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        resolve({ status: res.statusCode, body: JSON.parse(data) });
      });
    });

    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

describe("Habit Tracker API", () => {
  it("GET /api/habits should return all habits", async () => {
    const res = await makeRequest("GET", "/api/habits");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
  });

  it("POST /api/habits should create a new habit", async () => {
    const res = await makeRequest("POST", "/api/habits", {
      name: "Meditate",
      frequency: "daily",
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.name, "Meditate");
  });

  it("POST /api/habits should return 400 for missing fields", async () => {
    const res = await makeRequest("POST", "/api/habits", { name: "Test" });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.success, false);
  });

  it("DELETE /api/habits/:id should delete a habit", async () => {
    const res = await makeRequest("DELETE", "/api/habits/1");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
  });

  it("DELETE /api/habits/:id should return 404 for non-existent habit", async () => {
    const res = await makeRequest("DELETE", "/api/habits/999");
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.success, false);
  });
});
