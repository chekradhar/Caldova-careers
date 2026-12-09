import { describe, it, expect } from "vitest";
import { filterJobs, sortByNewest, formatPostedDate } from "./jobs";
import type { Job } from "../types/job";

/** Create a job fixture with configurable department and location values. */
function makeJob(
  slug: string,
  postedDate: string,
  department = "Technology",
  location = "Remote",
): Job {
  return {
    slug,
    title: `Role ${slug}`,
    department,
    location,
    type: "Full-time",
    remote: true,
    postedDate,
    summary: "A role.",
  };
}

describe("sortByNewest", () => {
  it("orders jobs by posted date, newest first", () => {
    const jobs = [
      makeJob("a", "2027-01-01"),
      makeJob("b", "2027-03-15"),
      makeJob("c", "2027-02-10"),
    ];
    expect(sortByNewest(jobs).map((j) => j.slug)).toEqual(["b", "c", "a"]);
  });

  it("does not mutate the input array", () => {
    const jobs = [makeJob("a", "2027-01-01"), makeJob("b", "2027-03-15")];
    const original = jobs.map((j) => j.slug);
    sortByNewest(jobs);
    expect(jobs.map((j) => j.slug)).toEqual(original);
  });
});

describe("filterJobs", () => {
  const jobs = [
    makeJob("a", "2027-01-01", "Technology", "Remote"),
    makeJob("b", "2027-01-02", "Technology", "Seattle"),
    makeJob("c", "2027-01-03", "Research", "Remote"),
    makeJob("d", "2027-01-04", "Research", "Seattle"),
    makeJob("e", "2027-01-05", "Finance", "Toronto"),
  ];

  it("filters by multiple departments", () => {
    expect(
      filterJobs(jobs, ["Technology", "Research"], []).map((job) => job.slug),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("filters by multiple locations", () => {
    expect(
      filterJobs(jobs, [], ["Remote", "Seattle"]).map((job) => job.slug),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("combines department and location selections with AND semantics", () => {
    expect(
      filterJobs(jobs, ["Technology", "Research"], ["Seattle"]).map(
        (job) => job.slug,
      ),
    ).toEqual(["b", "d"]);
  });

  it("returns all jobs when both selections are empty", () => {
    expect(filterJobs(jobs, [], [])).toEqual(jobs);
  });

  it("returns no jobs when selected values do not match", () => {
    expect(filterJobs(jobs, ["Engineering"], [])).toEqual([]);
  });
});

describe("formatPostedDate", () => {
  it("formats an ISO date as a readable string", () => {
    expect(formatPostedDate("2027-01-05")).toBe("January 5, 2027");
  });

  it("returns the raw value when the date is unparseable", () => {
    expect(formatPostedDate("not-a-date")).toBe("not-a-date");
  });
});
