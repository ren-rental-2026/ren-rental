/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import homeMock from "../../../src/data/home/content/home-content-bundle.js";

it("shows a founder icon when a profile image is missing", async () => {
  const Founders = (
    await import("../../../src/pages/home/components/FoundersSection/FoundersSection")
  ).default;
  const content = structuredClone(homeMock.content.founders);
  content.founders[0].imageUrl = "";
  render(<Founders content={content} />);
  expect(
    screen
      .getByRole("heading", { name: "Ajith S" })
      .closest(".ed-founder-card"),
  ).toHaveTextContent("verified");
  expect(screen.queryByAltText("Ajith S")).not.toBeInTheDocument();
});

it("renders nothing when founder content is unavailable", async () => {
  const Founders = (
    await import("../../../src/pages/home/components/FoundersSection/FoundersSection")
  ).default;
  const { container } = render(<Founders content={null} />);
  expect(container).toBeEmptyDOMElement();
});
