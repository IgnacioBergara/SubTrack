import { describe, expect, it } from "vitest";
import { readSessionToken, SESSION_COOKIE } from "./session-cookie";

function requestWithCookie(cookie?: string): Request {
  return new Request("http://localhost/", { headers: cookie ? { Cookie: cookie } : {} });
}

describe("readSessionToken (RF-05)", () => {
  it("reads the session token among other cookies", () => {
    expect(readSessionToken(requestWithCookie(`theme=dark; ${SESSION_COOKIE}=abc; lang=es`))).toBe(
      "abc",
    );
  });

  it("keeps an '=' that is part of the token", () => {
    expect(readSessionToken(requestWithCookie(`${SESSION_COOKIE}=ab=c`))).toBe("ab=c");
  });

  it("returns null when there is no Cookie header", () => {
    expect(readSessionToken(requestWithCookie())).toBeNull();
  });

  it("returns null when the session cookie is missing", () => {
    expect(readSessionToken(requestWithCookie("theme=dark"))).toBeNull();
  });

  it("returns null when the session cookie is present but empty", () => {
    expect(readSessionToken(requestWithCookie(`${SESSION_COOKIE}=`))).toBeNull();
  });
});
