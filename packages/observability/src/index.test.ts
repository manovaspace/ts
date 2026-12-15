import { describe, expect, it } from "vitest";
import { scrubObject, scrubSentryEvent, scrubValue } from "./index.js";

describe("scrubValue and scrubObject", () => {
  it("redacts sensitive keys including cookie, set-cookie, api-key, apikey, and credential", () => {
    expect(scrubValue("cookie", "sid=123")).toBe("[Redacted]");
    expect(scrubValue("Set-Cookie", "sid=123; HttpOnly")).toBe("[Redacted]");
    expect(scrubValue("X-API-Key", "secret-key")).toBe("[Redacted]");
    expect(scrubValue("apiKey", "secret-key")).toBe("[Redacted]");
    expect(scrubValue("userCredentials", { a: 1 })).toBe("[Redacted]");
    expect(scrubValue("content-type", "application/json")).toBe(
      "application/json",
    );
  });

  it("recursively scrubs nested objects and arrays", () => {
    const input = {
      safe: "ok",
      items: [
        { token: "tok-1", label: "first" },
        [{ password: "pw", nested: { apiKey: "key-1", count: 2 } }],
      ],
    };

    expect(scrubObject(input)).toEqual({
      safe: "ok",
      items: [
        { token: "[Redacted]", label: "first" },
        [
          {
            password: "[Redacted]",
            nested: { apiKey: "[Redacted]", count: 2 },
          },
        ],
      ],
    });
  });
});

describe("scrubSentryEvent", () => {
  it("scrubs request headers, cookies, data, and query_string", () => {
    const event = {
      request: {
        url: "https://example.com/api/login",
        method: "POST",
        headers: {
          authorization: "Bearer secret",
          cookie: "session=abc",
          "set-cookie": "session=abc; Path=/",
          "x-api-key": "key-123",
          "content-type": "application/json",
        },
        cookies: {
          sid: "session-secret",
          theme: "dark",
        },
        data: {
          username: "ali",
          credentials: { password: "pw" },
          steps: [{ otp: "123456", step: 1 }],
        },
        query_string: "?token=secret-tok&page=2&api-key=k1",
      },
    };

    const scrubbed = scrubSentryEvent(event);

    expect(scrubbed.request).toEqual({
      url: "https://example.com/api/login",
      method: "POST",
      headers: {
        authorization: "[Redacted]",
        cookie: "[Redacted]",
        "set-cookie": "[Redacted]",
        "x-api-key": "[Redacted]",
        "content-type": "application/json",
      },
      cookies: {
        sid: "[Redacted]",
        theme: "[Redacted]",
      },
      data: {
        username: "ali",
        credentials: "[Redacted]",
        steps: [{ otp: "[Redacted]", step: 1 }],
      },
      query_string: "?token=[Redacted]&page=2&api-key=[Redacted]",
    });

    // Pure helper must not mutate input
    expect(event.request.headers.authorization).toBe("Bearer secret");
    expect(event.request.cookies.sid).toBe("session-secret");
  });

  it("scrubs string cookies and object/array query_string variants", () => {
    expect(
      scrubSentryEvent({
        request: {
          cookies: "sid=abc; csrf=xyz",
          query_string: { code: "9999", view: "list" },
        },
      }).request,
    ).toEqual({
      cookies: "[Redacted]",
      query_string: { code: "[Redacted]", view: "list" },
    });

    expect(
      scrubSentryEvent({
        request: {
          query_string: [
            ["apikey", "secret"],
            ["sort", "asc"],
          ],
        },
      }).request,
    ).toEqual({
      query_string: [
        ["apikey", "[Redacted]"],
        ["sort", "asc"],
      ],
    });
  });

  it("scrubs extra, contexts, breadcrumbs, and user fields", () => {
    const scrubbed = scrubSentryEvent({
      extra: {
        payload: {
          secret: "top-secret",
          tags: [{ code: "1234", id: "t1" }],
        },
      },
      contexts: {
        auth: {
          accessToken: "jwt-123",
          provider: "keycloak",
        },
      },
      breadcrumbs: [
        {
          category: "http",
          data: {
            headers: {
              authorization: "Bearer abc",
              "x-request-id": "req-1",
            },
            apiKey: "k-999",
          },
        },
      ],
      user: {
        id: "u-1",
        email: "user@example.com",
        password: "secret",
        credential: "cred-1",
      },
    });

    expect(scrubbed).toEqual({
      extra: {
        payload: {
          secret: "[Redacted]",
          tags: [{ code: "[Redacted]", id: "t1" }],
        },
      },
      contexts: {
        auth: {
          accessToken: "[Redacted]",
          provider: "keycloak",
        },
      },
      breadcrumbs: [
        {
          category: "http",
          data: {
            headers: {
              authorization: "[Redacted]",
              "x-request-id": "req-1",
            },
            apiKey: "[Redacted]",
          },
        },
      ],
      user: {
        id: "u-1",
        email: "user@example.com",
        password: "[Redacted]",
        credential: "[Redacted]",
      },
    });
  });

  it("handles partial or missing fields without throwing", () => {
    expect(scrubSentryEvent({})).toEqual({});
    expect(scrubSentryEvent({ request: {} })).toEqual({ request: {} });
    expect(
      scrubSentryEvent({
        request: {
          headers: undefined,
          cookies: undefined,
          data: undefined,
          query_string: "%E0%A4%A=bad&token=123",
        },
      }),
    ).toEqual({
      request: {
        headers: undefined,
        cookies: undefined,
        data: undefined,
        query_string: "%E0%A4%A=bad&token=[Redacted]",
      },
    });
  });
});
