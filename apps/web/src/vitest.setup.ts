import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { i18n } from "@lingui/core";
import { catalogs } from "@echo/i18n";
import { afterEach } from "vitest";

i18n.load(catalogs);
i18n.activate("en");

// Testing Library only self-registers cleanup on first import, which `isolate: false` shares across files.
afterEach(cleanup);

if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
if (!Element.prototype.getAnimations) {
  Element.prototype.getAnimations = () => [];
}
if (typeof ResizeObserver === "undefined") {
  class ResizeObserverStub implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  global.ResizeObserver = ResizeObserverStub;
}
if (typeof IntersectionObserver === "undefined") {
  class IntersectionObserverStub implements IntersectionObserver {
    root = null;
    rootMargin = "";
    scrollMargin = "";
    thresholds = [];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  global.IntersectionObserver = IntersectionObserverStub;
}
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}
