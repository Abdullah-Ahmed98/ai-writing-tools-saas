import assert from "node:assert/strict";
import { test } from "node:test";
import { emailProblem, passwordProblem } from "./email-rules.ts";

const ok = (e: string) => assert.equal(emailProblem(e), null, `expected ${e} to pass`);
const bad = (e: string) => assert.notEqual(emailProblem(e), null, `expected ${e} to fail`);

test("real addresses pass", () => {
  ok("jane.doe@gmail.com");
  ok("first+tag@outlook.com");
  ok("a_b-c@yahoo.co.uk");
  ok("writer@protonmail.com");
});

test("disposable and dummy domains fail", () => {
  bad("x@mailinator.com");
  bad("x@foo.yopmail.com");
  bad("x@example.com");
  bad("x@test.com");
  bad("x@email.com");
});

test("role accounts fail", () => {
  bad("admin@company.com");
  bad("test@gmail.com");
  bad("noreply@gmail.com");
  bad("info+1@company.com");
});

test("typos are caught", () => {
  assert.match(emailProblem("a@gmial.com") ?? "", /gmail\.com/);
  bad("a@yahoo.co");
});

test("malformed input fails", () => {
  bad("");
  bad("plainaddress");
  bad("a@b");
  bad("a@@b.com");
  bad("a@b..com");
  bad("a@b.c");
  bad("a@b.123");
});

test("passwords", () => {
  assert.equal(passwordProblem("Tr0ub4dor&3"), null);
  assert.notEqual(passwordProblem("Password1!"), null); // common substring
  assert.notEqual(passwordProblem("alllowercase1!"), null);
  assert.notEqual(passwordProblem("NoSymbols123"), null);
  assert.notEqual(passwordProblem("Sh0rt!"), null);
});
