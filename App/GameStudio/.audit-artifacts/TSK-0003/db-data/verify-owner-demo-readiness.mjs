import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';

const local = 'D:/botly/App/.tmp/healthclues-owner-demo';
const config = JSON.parse(readFileSync(`${local}/owner-demo-runtime.json`, 'utf8'));
const qa = JSON.parse(readFileSync(`${local}/mobile-qa-session.json`, 'utf8'));
const auth = 'http://127.0.0.1:54321/auth/v1';
const mail = 'http://127.0.0.1:54324/api/v1';
assert.equal(config.projectId, 'healthclues-owner-demo');
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
assert.ok(typeof qa.email === 'string' && /^[^\s@]+@[^\s@]+$/.test(qa.email) && typeof qa.userId === 'string',
  'Expected an existing QA recipient from the Owner Demo session record');
const headers = { apikey:config.publishableKey, 'Content-Type':'application/json' };

async function request(url, options, expected) {
  const response = await fetch(url, {...options,signal:AbortSignal.timeout(8000)});
  assert.equal(response.status, expected, `${options?.method ?? 'GET'} ${new URL(url).pathname}`);
  return response;
}

const [health, settings, rest, mailpit] = await Promise.all([
  request(`${auth}/health`, {}, 200),
  request(`${auth}/settings`, {headers}, 200),
  request(`${config.apiUrl}/rest/v1/healthclues_catalog_items?select=id&limit=0`, {headers}, 200),
  request(`${mail}/info`, {}, 200),
]);
async function messages() {
  return (await (await request(`${mail}/messages?limit=30`, {}, 200)).json()).messages;
}
const previous = new Set((await messages()).map(item => item.ID));
const sent = await request(`${auth}/otp`, {method:'POST',headers,body:JSON.stringify({email:qa.email,create_user:false})}, 200);
let token;
let messageId;
let verificationStatus;
try {
  for (let attempt = 0; attempt < 30; attempt++) {
    const item = (await messages()).find(row => !previous.has(row.ID)
      && row.To?.some(recipient => recipient.Address.toLowerCase() === qa.email.toLowerCase()));
    if (!item) { await setTimeout(400); continue; }
    messageId = item.ID;
    const message = await (await request(`${mail}/message/${encodeURIComponent(messageId)}`, {}, 200)).json();
    const body = `${message.HTML ?? ''}\n${message.Text ?? ''}`.replaceAll('&amp;', '&');
    const link = body.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/i)?.[0];
    if (link) {
      const url = new URL(link);
      assert.equal(url.origin, config.apiUrl, 'OTP verification must stay on Owner Demo');
      const verified = await request(url, {redirect:'manual'}, 303);
      verificationStatus = verified.status;
      token = new URLSearchParams(new URL(verified.headers.get('location')).hash.slice(1)).get('access_token');
    } else {
      const code = body.match(/\b\d{6}\b/)?.[0];
      assert.ok(code, 'Mailpit verification code is present');
      const verified = await request(`${auth}/verify`, {method:'POST',headers,body:JSON.stringify({email:qa.email,token:code,type:'email'})}, 200);
      verificationStatus = verified.status;
      token = (await verified.json()).access_token;
    }
    break;
  }
  assert.ok(token, 'No fresh verifiable OTP from local Mailpit');
  const sessionHeaders = {...headers,Authorization:`Bearer ${token}`};
  const lookup = await request(`${auth}/user`, {headers:sessionHeaders}, 200);
  const user = await lookup.json();
  assert.equal(user.id, qa.userId, 'OTP must resolve to the existing isolated QA account');
  assert.ok(user.email_confirmed_at);
  const campaign = await request('http://127.0.0.1:3429/api/healthclues/mobile-detective/campaign', {headers:sessionHeaders}, 200);
  const content = await campaign.json();
  assert.ok(content.cases?.length > 0 && Array.isArray(content.progress));
  console.log(JSON.stringify({project:config.projectId,authHealth:health.status,authSettings:settings.status,rest:rest.status,
    mailpit:mailpit.status,otp:sent.status,newOtpDelivered:true,verification:verificationStatus,authenticatedUser:lookup.status,
    confirmedExistingQaOwner:true,authenticatedCampaign:campaign.status,publishedCases:content.cases.length}));
} finally {
  if (token) await request(`${auth}/logout?scope=local`, {method:'POST',headers:{...headers,Authorization:`Bearer ${token}`}}, 204);
}
