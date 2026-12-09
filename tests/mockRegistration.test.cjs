// Run against the compiled/bundled mockRegistrationEntry.ts.
const assert = require("node:assert/strict");
const data = new Map();
const storage = {
  getItem: k => data.has(k) ? data.get(k) : null,
  setItem: (k,v) => data.set(k,String(v)),
  removeItem: k => data.delete(k),
};
global.localStorage = storage;
global.window = {localStorage:storage, location:{hostname:"localhost",search:""}};
const {mockApi} = require(process.argv[2]);
(async () => {
  const valid = [["学","abcde123","学"],["  一二三四五六七八九十  ","abcdefghijklmno1","一二三四五六七八九十"],["𠮷","a1!@#$%^","𠮷"],["甲","a1😀😀😀😀😀😀","甲"]];
  for(const [name,password,expected] of valid){
    const result=await mockApi.register(name,password);
    assert.equal(result.username,expected);
    assert.equal(storage.getItem("studyflow:mock:username"),expected);
  }
  const invalid=[["","abcde123"],["  ","abcde123"],["一二三四五六七八九十一","abcde123"],["a","a123456"],["a","a".repeat(16)+"1"],["a","abcdefgh"],["a","12345678"],["a","abcdefgh１"]];
  for(const [name,password] of invalid){
    const before=storage.getItem("studyflow:mock:username");
    await assert.rejects(()=>mockApi.register(name,password));
    assert.equal(storage.getItem("studyflow:mock:username"),before,"invalid registration must not change identity");
  }
  assert.equal((await mockApi.login("legacy_username","123456")).username,"legacy_username");
  console.log("PASS "+(valid.length+invalid.length+1)+" Mock registration/legacy login cases");
})().catch(error=>{console.error(error);process.exitCode=1;});
