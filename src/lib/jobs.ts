/**
 * Pure, side-effect-free helpers for working with job postings.
 *
 * These operate on plain `Job[]` arrays (already loaded from the content
 * collection by the calling page) so they can be unit tested without the Astro
 * content runtime or a database.
 */
import type { Job } from "../types/job";

/** Return jobs sorted by posted date, newest first (does not mutate input). */
export function sortByNewest(jobs: Job[]): Job[] {
  return [...jobs].sort(
    (a, b) =>
      new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime(),
  );
}

/**
 * Filter jobs by selected departments and locations without mutating input.
 *
 * Selections are ORed within each field and ANDed between fields. Empty selections do not filter.
 */
export function filterJobs(
  jobs: Job[],
  departments: string[],
  locations: string[],
): Job[] {
  const selectedDepartments = new Set(departments);
  const selectedLocations = new Set(locations);

  return jobs.filter(
    (job) =>
      (selectedDepartments.size === 0 ||
        selectedDepartments.has(job.department)) &&
      (selectedLocations.size === 0 || selectedLocations.has(job.location)),
  );
}

/**
 * Format an ISO-8601 date as a human-readable posted date,
 * e.g. "January 5, 2027". Falls back to the raw value if unparseable.
 */
export function formatPostedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
