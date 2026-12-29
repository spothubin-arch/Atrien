import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { contact } from '../lib/contact.js';
import { interests, values } from '../lib/enquiries.js';

const base = 'https://www.atrein.com';
const sample = { id:randomUUID(), name:' Example ', email:'test@example.invalid', interest:interests[0] };
function request(body, headers={}) {
  return new Request(base+'/api/enquiries', {
    method:'POST', headers:{origin:base,'content-type':'application/json', ...headers},
    body:JSON.stringify(body)
  });
}

test('no public reads and no database writes for invalid requests', async () => {
  let calls = 0;
  const save = async () => { calls++; return 201; };
  for (const [req, expected] of [
    [new Request(base+'/api/enquiries'),405], [request(sample,{origin:'https://other.invalid'}),403],
    [request(sample,{'content-type':'text/plain'}),415], [request({message:'x'.repeat(33000)}),413],
    ...[{name:'  '},{name:'a'.repeat(121)},{email:'user@'}, {id:'invalid'}, {interest:'unknown'},
      {company:42}, {website:'spam'}, {message:'x'.repeat(4001)}].map(bad => [request({...sample,...bad}),400])
  ]) assert.equal((await contact(req,save)).status,expected);
  assert.equal(calls,0);
});
test('valid requests accept all five options and return no private fields', async () => {
  for(const interest of interests) {
    let recorded;
    const response = await contact(request({...sample, interest}), async data => {recorded=data;return 201;});
    assert.equal(response.status,201);
    assert.deepEqual(await response.json(),{saved:true});
    assert.deepEqual(values(recorded,'192.0.2.1','test').slice(0,6),[sample.id,'Example',sample.email,null,interest,null]);
    assert.match(values(recorded,'192.0.2.1','test')[6],/^[a-f0-9]{64}$/);
  }
});
test('only saved submissions show success',async () => {
  for(const code of [200,409,429,503]){
    const response=await contact(request(sample),async()=>code);
    assert.equal(response.status,code);
    assert.equal((await response.json()).saved,code===200);
    assert.equal(response.headers.get('cache-control'),'no-store');
  }
});
