import "@testing-library/jest-dom/vitest";

window.localStorage.setItem("mimo-shop-panel-profile-v1", "Isabela");
window.localStorage.setItem("mimo-shop-admin-auth-v1", "Isabela");

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
