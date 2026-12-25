import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  isCurrentPageShopifyWebPixelSandbox,
  isShopifyWebPixelSandboxUrl,
} from "../src/shopify-web-pixel-sandbox";

describe("SDK Shopify web pixel sandbox matcher", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: {
        href: "https://bearcountrymetalworks.ca/web-pixels@abc/custom/web-pixel-167542847@1/sandbox/modern/",
        origin: "https://bearcountrymetalworks.ca",
        pathname: "/web-pixels@abc/custom/web-pixel-167542847@1/sandbox/modern/",
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("detects sandbox URLs", () => {
    expect(
      isShopifyWebPixelSandboxUrl(
        "/web-pixels@abc/custom/web-pixel-167542847@1/sandbox/modern/",
      ),
    ).toBe(true);
    expect(isShopifyWebPixelSandboxUrl("/pages/thank-you")).toBe(false);
  });

  it("detects the current sandbox page", () => {
    expect(isCurrentPageShopifyWebPixelSandbox()).toBe(true);
  });
});
