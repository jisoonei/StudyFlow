const assert = require("node:assert/strict");
const { registrationError } = require(process.argv[2]);
const valid = [
  ["学","abcde123"], ["a","abcdefghijklmno1"], ["1","abcde123"],
  ["一二三四五六七八九十","Abcd1234"], ["学习Study12","abcde123"], ["𠮷","abcd1234"],
  ["   学   ","abcde123"], ["a","a1!@#$%^"], ["a","a1😀😀😀😀😀😀"],
];
for (const [u,p] of valid) assert.equal(registrationError(u,p),null,JSON.stringify([u,p]));
const invalidNames = ["", "   ", "一二三四五六七八九十一", "abcdefghijk", "𠮷".repeat(11)];
for (const u of invalidNames) assert.notEqual(registrationError(u,"abcde123"),null,u);
const invalidPasswords = ["", "a123456", "a".repeat(16)+"1", "abcdefgh", "12345678", "!@#$%^&*", "中文密码1234", "abcdefgh１", "a1😀".repeat(6)];
for (const p of invalidPasswords) assert.notEqual(registrationError("学",p),null,p);
assert.equal(registrationError("a","a1"+ " ".repeat(6)),null,"spaces not silently trimmed");
console.log("PASS "+(valid.length+invalidNames.length+invalidPasswords.length+1)+" registration boundary cases");
