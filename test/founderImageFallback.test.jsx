import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("../src/data/founders.json", async (importOriginal) => {
  const original = await importOriginal();
  return {
    default: {
      ...original.default,
      founders: original.default.founders.map((founder, index) =>
        index === 0 ? { ...founder, imageUrl: "" } : founder,
      ),
    },
  };
});

it("shows a founder icon when a profile image is missing", async () => {
  const Founders = (await import("../src/pages/home/founders")).default;
  render(<Founders />);
  expect(
    screen
      .getByRole("heading", { name: "Ajith S" })
      .closest(".ed-founder-card"),
  ).toHaveTextContent("verified");
  expect(screen.queryByAltText("Ajith S")).not.toBeInTheDocument();
});
