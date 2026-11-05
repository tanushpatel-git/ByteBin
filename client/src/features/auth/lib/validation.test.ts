import { describe, expect, it } from "vitest";
import { validateAuthField, validateAuthForm } from "./validation";

const base = { name: "", email: "", password: "", role: "student" };

describe("validateAuthField — email", () => {
  it("accepts a normal address", () => {
    expect(validateAuthField("email", { ...base, email: "dev@bytebin.dev" }, true)).toBe("");
  });

  it("rejects an empty address", () => {
    expect(validateAuthField("email", base, true)).toMatch(/enter your email/i);
  });

  it("rejects an address without a domain", () => {
    expect(validateAuthField("email", { ...base, email: "dev@bytebin" }, true)).toMatch(/valid email/i);
  });

  it("rejects an address without a local part", () => {
    expect(validateAuthField("email", { ...base, email: "@bytebin.dev" }, true)).toMatch(/valid email/i);
  });
});

describe("validateAuthField — password", () => {
  it("requires at least 8 characters on register", () => {
    expect(validateAuthField("password", { ...base, password: "abc1" }, true)).toMatch(/at least 8/i);
  });

  it("requires a letter and a number on register", () => {
    expect(validateAuthField("password", { ...base, password: "passwordonly" }, true)).toMatch(/letter and one number/i);
  });

  it("rejects whitespace in a new password", () => {
    expect(validateAuthField("password", { ...base, password: "pass word1" }, true)).toMatch(/cannot contain spaces/i);
  });

  it("accepts a strong register password", () => {
    expect(validateAuthField("password", { ...base, password: "bytebin2026" }, true)).toBe("");
  });

  it("only checks presence on login", () => {
    expect(validateAuthField("password", { ...base, password: "short" }, false)).toMatch(/at least 8/i);
  });
});

describe("validateAuthField — name and role", () => {
  it("requires a name only on register", () => {
    expect(validateAuthField("name", base, true)).toMatch(/enter your name/i);
    expect(validateAuthField("name", base, false)).toBe("");
  });

  it("rejects digits in a name", () => {
    expect(validateAuthField("name", { ...base, name: "Alex 42" }, true)).toMatch(/letters, spaces/i);
  });

  it("rejects a role outside the allowed set", () => {
    expect(validateAuthField("role", { ...base, role: "admin" }, true)).toMatch(/option that fits/i);
  });

  it("rejects the retired guest role", () => {
    expect(validateAuthField("role", { ...base, role: "guest" }, true)).toMatch(/option that fits/i);
  });
});

describe("validateAuthForm", () => {
  it("collects every invalid field for register", () => {
    const errors = validateAuthForm({ name: "A", email: "nope", password: "abc", role: "student" }, true);
    expect(Object.keys(errors).sort()).toEqual(["email", "name", "password"]);
  });

  it("only checks email and password on login", () => {
    const errors = validateAuthForm({ name: "", email: "dev@bytebin.dev", password: "bytebin2026", role: "student" }, false);
    expect(errors).toEqual({});
  });

  it("returns no errors for a valid register payload", () => {
    const errors = validateAuthForm({ name: "Alex Morgan", email: "dev@bytebin.dev", password: "bytebin2026", role: "student" }, true);
    expect(errors).toEqual({});
  });
});
