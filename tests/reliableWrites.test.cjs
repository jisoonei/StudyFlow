// Bundle api/client.ts and lib/authToken.ts into one entry, with the feature on/off.
const assert = require("node:assert/strict");
global.window = {location:{hostname:"localhost",search:""}};
const {api,setToken,reliableWrites} = require(process.argv[2]);
const calls=[];
const ok = () => new Response("1",{status:201});
async function run(){
  setToken("account-a");
  global.fetch=async(url,opts)=>{
    calls.push([url,opts.body]);
    if(calls.length===1) throw new TypeError("lost");
    return ok();
  };
  const input={title:"demo",plannedMinutes:10};
  if(!reliableWrites){
    await assert.rejects(api.createTask(input),/lost/);
    assert.deepEqual(calls,[["/api/tasks",JSON.stringify(input)]]);
    return;
  }
  assert.equal(await api.createTask(input),1);
  assert.equal(calls.length,2);
  assert.deepEqual(calls[0],calls[1]);
  assert.equal(calls[0][0],"/api/v1/reliable/tasks");
  await api.createTask(input);
  assert.notEqual(JSON.parse(calls[0][1]).clientRequestId,JSON.parse(calls[2][1]).clientRequestId);
  calls.length=0;
  await api.completeTask(1,75);
  assert.deepEqual(calls[0],calls[1]);
  assert.equal(calls[0][0],"/api/v1/reliable/tasks/1/complete");
  let count=0;
  global.fetch=async()=>{ count++;setToken("account-b");throw new TypeError("lost"); };
  await assert.rejects(api.createTask(input),/lost/);
  assert.equal(count,1);
  for(const status of [404,409,500]){
    count=0;
    global.fetch=async()=>{ count++;return new Response("{}",{status}); };
    await assert.rejects(api.createTask(input),e=>e.status===status);
    assert.equal(count,1);
  }
}
run().then(()=>console.log("PASS reliableWrites =",reliableWrites)).catch(e=>{console.error(e);process.exitCode=1});
