import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("@iconify/react", () => ({ InlineIcon: () => null }));
// Exercise the real registry, sector and focus effects without a GPU or network.
jest.mock("./components/initThree", () => ({
  initThree: async ({ camera, mesh }: any) => ({
    camera, mesh, renderer: { domElement: globalThis.document.createElement("canvas") },
  }),
}));
jest.mock("./components/space-ship-app/util/tactical/preparation", () => ({}));
jest.mock("./components/space-ship-app/util/texture/loadTexture", () => ({
  loadTexture: async () => new (require("three").Texture)(),
}));
jest.mock("./components/space-ship-app/util/tactical/fleet", () => ({
  loadAssembly: async () => {
    const THREE = require("three");
    const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    return new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  },
}));
jest.mock("three/examples/jsm/renderers/CSS2DRenderer.js", () => {
  const THREE = require("three");
  return { CSS2DObject: class extends THREE.Object3D {
    center = new THREE.Vector2();
  } };
});

test("can inspect a ship, expand the view and return to overview", async () => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: true });
  render(<App />);
  await screen.findByRole("navigation", { name: "Sectors" });
  fireEvent(window, new CustomEvent("station-select", { detail: { id: "PRX-01" } }));
  expect(screen.getByRole("button", { name: "Zoom in" })).toBeTruthy();
  fireEvent.click(screen.getByText("HIDE INFO"));
  expect(screen.getByText("SHOW INFO")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("group", { name: "Model view" })).toBeNull();
});
