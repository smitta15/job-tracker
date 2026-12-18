const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { RemotiveJobProvider } = require("../dist/services/remotive.provider.js");

test("Remotive broad search omits the role filter and includes different job types", async (t) => {
  const originalGet = axios.get;
  let requestOptions;
  axios.get = async (_url, options) => {
    requestOptions = options;
    return {
      data: {
        jobs: [
          { id: 101, title: "Accountant", url: "https://jobs.example/accountant" },
          { id: 202, title: "Product Designer", url: "https://jobs.example/designer" },
        ],
      },
    };
  };
  t.after(() => {
    axios.get = originalGet;
  });

  const jobs = await new RemotiveJobProvider().searchJobs({ role: "", location: "" });

  assert.equal(requestOptions.params.search, undefined);
  assert.equal(requestOptions.params.limit, 100);
  assert.deepEqual(jobs.map((job) => job.title), ["Accountant", "Product Designer"]);
});
