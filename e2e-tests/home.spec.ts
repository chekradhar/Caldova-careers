import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Derive the expected posting count from the job content collection so this
// assertion stays correct as roles are added or removed.
const jobsDir = fileURLToPath(new URL("../src/content/jobs", import.meta.url));
const expectedRoleCount = readdirSync(jobsDir).filter((f) =>
  f.endsWith(".md"),
).length;

/** Return the first checkbox's value from a filter group. */
async function firstCheckboxValue(page: Page, testId: string): Promise<string> {
  const value = await page
    .getByTestId(testId)
    .getByRole("checkbox")
    .first()
    .getAttribute("value");
  if (value === null) {
    throw new Error(`Expected ${testId} to contain at least one checkbox.`);
  }
  return value;
}

test.describe("Open roles listing", () => {
  test("shows the roles grid with all postings", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Open roles" }),
    ).toBeVisible();

    const grid = page.getByTestId("roles-grid");
    await expect(grid).toBeVisible();
    await expect(page.getByTestId("role-card")).toHaveCount(expectedRoleCount);
  });

  test("filters roles by department", async ({ page }) => {
    await page.goto("/");
    const departmentFilter = page.getByTestId("department-filter");
    const department = await firstCheckboxValue(page, "department-filter");
    const expectedCount = await page
      .getByTestId("role-filter-item")
      .evaluateAll(
        (items, selectedDepartment) =>
          items.filter(
            (item) =>
              item.getAttribute("data-department") === selectedDepartment,
          ).length,
        department,
      );

    await departmentFilter
      .getByRole("checkbox", { name: department, exact: true })
      .check();

    const visibleRoles = page.locator(
      '[data-testid="role-filter-item"]:visible',
    );
    await expect(visibleRoles).toHaveCount(expectedCount);
    const visibleDepartments = await visibleRoles.evaluateAll((items) =>
      items.map((item) => item.getAttribute("data-department")),
    );
    expect(visibleDepartments.every((value) => value === department)).toBe(
      true,
    );
  });

  test("filters roles by location", async ({ page }) => {
    await page.goto("/");
    const locationFilter = page.getByTestId("location-filter");
    const location = await firstCheckboxValue(page, "location-filter");
    const expectedCount = await page
      .getByTestId("role-filter-item")
      .evaluateAll(
        (items, selectedLocation) =>
          items.filter(
            (item) => item.getAttribute("data-location") === selectedLocation,
          ).length,
        location,
      );

    await locationFilter
      .getByRole("checkbox", { name: location, exact: true })
      .check();

    const visibleRoles = page.locator(
      '[data-testid="role-filter-item"]:visible',
    );
    await expect(visibleRoles).toHaveCount(expectedCount);
    const visibleLocations = await visibleRoles.evaluateAll((items) =>
      items.map((item) => item.getAttribute("data-location")),
    );
    expect(visibleLocations.every((value) => value === location)).toBe(true);
  });

  test("combines department and location filters", async ({ page }) => {
    await page.goto("/");
    const firstRole = page.getByTestId("role-filter-item").first();
    const department = await firstRole.getAttribute("data-department");
    const location = await firstRole.getAttribute("data-location");
    if (department === null || location === null) {
      throw new Error(
        "Expected the first role to have department and location values.",
      );
    }

    const expectedCount = await page
      .getByTestId("role-filter-item")
      .evaluateAll(
        (items, selectedValues) =>
          items.filter(
            (item) =>
              item.getAttribute("data-department") ===
                selectedValues.department &&
              item.getAttribute("data-location") === selectedValues.location,
          ).length,
        { department, location },
      );

    await page
      .getByTestId("department-filter")
      .getByRole("checkbox", { name: department, exact: true })
      .check();
    await page
      .getByTestId("location-filter")
      .getByRole("checkbox", { name: location, exact: true })
      .check();

    const visibleRoles = page.locator(
      '[data-testid="role-filter-item"]:visible',
    );
    await expect(visibleRoles).toHaveCount(expectedCount);
    const visibleRoleValues = await visibleRoles.evaluateAll((items) =>
      items.map((item) => ({
        department: item.getAttribute("data-department"),
        location: item.getAttribute("data-location"),
      })),
    );
    expect(
      visibleRoleValues.every(
        (values) =>
          values.department === department && values.location === location,
      ),
    ).toBe(true);
  });

  test("clears both filters and restores all roles", async ({ page }) => {
    await page.goto("/");
    await page
      .getByTestId("department-filter")
      .getByRole("checkbox", {
        name: await firstCheckboxValue(page, "department-filter"),
        exact: true,
      })
      .check();
    await page
      .getByTestId("location-filter")
      .getByRole("checkbox", {
        name: await firstCheckboxValue(page, "location-filter"),
        exact: true,
      })
      .check();

    await page.getByTestId("filters-reset").click();

    const departmentSelections = await page
      .getByTestId("department-filter")
      .evaluate((fieldset: HTMLElement) =>
        Array.from(
          fieldset.querySelectorAll<HTMLInputElement>(
            'input[type="checkbox"]:checked',
          ),
          (checkbox) => checkbox.value,
        ),
      );
    const locationSelections = await page
      .getByTestId("location-filter")
      .evaluate((fieldset: HTMLElement) =>
        Array.from(
          fieldset.querySelectorAll<HTMLInputElement>(
            'input[type="checkbox"]:checked',
          ),
          (checkbox) => checkbox.value,
        ),
      );
    expect(departmentSelections).toEqual([]);
    expect(locationSelections).toEqual([]);
    await expect(
      page.locator('[data-testid="role-filter-item"]:visible'),
    ).toHaveCount(expectedRoleCount);
  });

  test("shows a clear empty state when no roles match", async ({ page }) => {
    await page.goto("/");
    const missingPair = await page
      .getByTestId("role-filter-item")
      .evaluateAll((items) => {
        const departments = Array.from(
          new Set(
            items.map((item) => item.getAttribute("data-department") ?? ""),
          ),
        );
        const locations = Array.from(
          new Set(
            items.map((item) => item.getAttribute("data-location") ?? ""),
          ),
        );
        const existingPairs = new Set(
          items.map(
            (item) =>
              `${item.getAttribute("data-department")}\u0000${item.getAttribute("data-location")}`,
          ),
        );

        return departments
          .flatMap((department) =>
            locations.map((location) => ({ department, location })),
          )
          .find(
            ({ department, location }) =>
              !existingPairs.has(`${department}\u0000${location}`),
          );
      });

    if (missingPair === undefined) {
      throw new Error(
        "Expected the postings to include an unmatched department/location pair.",
      );
    }

    await page
      .getByTestId("department-filter")
      .getByRole("checkbox", { name: missingPair.department, exact: true })
      .check();
    await page
      .getByTestId("location-filter")
      .getByRole("checkbox", { name: missingPair.location, exact: true })
      .check();

    await expect(page.getByTestId("role-filter-empty")).toBeVisible();
    await expect(
      page.locator('[data-testid="role-filter-item"]:visible'),
    ).toHaveCount(0);
  });

  test("keeps multiple department and location checkboxes selected", async ({
    page,
  }) => {
    await page.goto("/");

    for (const testId of ["department-filter", "location-filter"]) {
      const filter = page.getByTestId(testId);
      const values = await filter
        .getByRole("checkbox")
        .evaluateAll((checkboxes) =>
          checkboxes
            .slice(0, 2)
            .map((checkbox) => (checkbox as HTMLInputElement).value),
        );
      if (values.length < 2) {
        throw new Error(
          `Expected ${testId} to contain at least two checkboxes.`,
        );
      }

      for (const value of values) {
        await filter
          .getByRole("checkbox", { name: value, exact: true })
          .check();
      }
      for (const value of values) {
        await expect(
          filter.getByRole("checkbox", { name: value, exact: true }),
        ).toBeChecked();
      }
    }
  });

  test("links through to a role detail page", async ({ page }) => {
    await page.goto("/");
    const firstCard = page.getByTestId("role-card").first();
    const title = await firstCard.getByTestId("role-title").textContent();
    await firstCard.click();
    await expect(page.getByTestId("role-detail-title")).toHaveText(
      title!.trim(),
    );
    await expect(page.getByTestId("apply-form")).toBeVisible();
  });

  for (const { title, location } of [
    { title: "Senior Frontend Engineer", location: "Remote (US & Canada)" },
    { title: "Financial Analyst", location: "Woodinville, WA, USA" },
  ]) {
    test(`shows ${title} location on its role card`, async ({ page }) => {
      await page.goto("/");
      const card = page.getByTestId("role-card").filter({
        has: page.getByRole("heading", { name: title, exact: true }),
      });

      await expect(card).toBeVisible();
      await expect(card.getByTestId("role-location")).toHaveText(location);
      await card.click();
      await expect(page.getByText(location, { exact: true })).toBeVisible();
    });
  }

  test("has no automatically detectable accessibility violations", async ({
    page,
  }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
