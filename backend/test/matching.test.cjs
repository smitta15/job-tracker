const test = require("node:test");
const assert = require("node:assert/strict");
const { scoreJob } = require("../dist/services/matching.service");

test("scores skills, experience, education, and employment preferences", () => {
  const result = scoreJob(
    {
      title: "Full Stack Developer",
      description: "React experience, 2 years of experience, and a bachelor's degree required.",
      employmentType: "full_time",
    },
    {
      role: "Full Stack Developer",
      skills: ["React", "Node"],
      experienceYears: 2,
      education: "Bachelor's degree",
      employmentType: "full_time",
    }
  );

  assert.equal(result.matchedSkills[0], "React");
  assert.deepEqual(result.missingSkills, ["Node"]);
  assert.equal(result.experienceScore, 100);
  assert.equal(result.educationScore, 100);
  assert.equal(result.employmentScore, 100);
  assert.ok(result.matchScore >= 75);
});

test("does not penalize candidates for an omitted skills profile", () => {
  const result = scoreJob(
    { title: "Software Engineer", description: "" },
    { role: "Software Engineer", skills: [] }
  );

  assert.equal(result.matchScore, 100);
  assert.deepEqual(result.missingSkills, []);
});

test("lowers match scores when stated profile preferences conflict", () => {
  const result = scoreJob(
    {
      title: "Full Stack Developer",
      description: "Requires 10 years of experience and a master's degree.",
      employmentType: "contract",
    },
    {
      role: "Full Stack Developer",
      skills: [],
      experienceYears: 2,
      education: "Bachelor's degree",
      employmentType: "full_time",
    }
  );

  assert.equal(result.experienceScore, 0);
  assert.equal(result.educationScore, 0);
  assert.equal(result.employmentScore, 0);
  assert.ok(result.matchScore < 70);
});
