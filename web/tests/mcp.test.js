import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../worker/index.js';

test('MCP Streamable HTTP server (/mcp + /llms.txt) handles initialize, tools, resources, and persona chat', async () => {
  let capturedByok = null;
  const app = createApp({
    llmCompleterFactory: (opts) => {
      capturedByok = opts?.byok || null;
      return async () => ({
        response: 'Test the premise before you bow to it.',
      });
    },
  });
  const env = { META_API_KEY: 'test-key' };

  const postMcp = (body, extraHeaders = {}) =>
    app.request(
      'https://dogmaticon.org/mcp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'cf-connecting-ip': '203.0.113.42',
          ...extraHeaders,
        },
        body: JSON.stringify(body),
      },
      env,
    );

  // 1. CORS preflight
  const preflight = await app.request('https://dogmaticon.org/mcp', { method: 'OPTIONS' }, env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');

  // 2. initialize
  const initRes = await postMcp({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', clientInfo: { name: 'test-client', version: '0.1.0' } },
  });
  assert.equal(initRes.status, 200);
  const initData = await initRes.json();
  assert.equal(initData.result.protocolVersion, '2025-03-26');
  assert.equal(initData.result.serverInfo.name, 'dogmaticon');

  // 3. notifications/initialized -> 202 Accepted
  const notifRes = await postMcp({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notifRes.status, 202);

  // 4. tools/list
  const listRes = await postMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const listData = await listRes.json();
  const toolNames = listData.result.tools.map((t) => t.name);
  assert.deepEqual(toolNames, [
    'dogmaticon_analyze',
    'dogmaticon_transform',
    'dogmaticon_crucible',
    'dogmaticon_persona_chat',
    'dogmaticon_presets',
    'dogmaticon_get_persona_kernel',
    'dogmaticon_verify_and_score',
  ]);

  // 4b. $0 agent-native tools: dogmaticon_get_persona_kernel + dogmaticon_verify_and_score
  const kernelRes = await postMcp({
    jsonrpc: '2.0',
    id: 21,
    method: 'tools/call',
    params: { name: 'dogmaticon_get_persona_kernel', arguments: { personaId: 'marcus-aurelius' } },
  });
  const kernelData = await kernelRes.json();
  assert.equal(kernelData.result.isError, false);
  assert.equal(kernelData.result.structuredContent.id, 'marcus-aurelius');
  assert.match(kernelData.result.structuredContent.systemPrompt, /INTACT CHARACTER KERNEL/);

  const verifyRes = await postMcp({
    jsonrpc: '2.0',
    id: 22,
    method: 'tools/call',
    params: {
      name: 'dogmaticon_verify_and_score',
      arguments: {
        sourceText: 'Hard work and discipline beat comfort every single day.',
        draftIr: {
          title: 'Discipline Over Comfort',
          summary: 'Elevates discipline above comfort.',
          verdict: 'Classic high-agency ethic.',
          axioms: [
            { id: 'a1', claim: 'Discipline beats comfort.', quote: 'discipline beat comfort', provenance: 'explicit_in_text' },
            { id: 'a2', claim: 'Fabricated quote test.', quote: 'this quote is hallucinated', provenance: 'explicit_in_text' },
          ],
          values: [
            { key: 'agency', polarity: 'promote', weight: 0.9 },
            { key: 'comfort', polarity: 'subordinate', weight: 0.8 },
          ],
          operators: [],
        },
      },
    },
  });
  const verifyData = await verifyRes.json();
  assert.equal(verifyData.result.isError, false);
  assert.equal(verifyData.result.structuredContent.ir.axioms[0].span.verified, true);
  assert.equal(verifyData.result.structuredContent.ir.axioms[1].provenance, 'reconstructed_assumption');
  assert.ok(verifyData.result.structuredContent.worldviewMix.matches.length > 0);

  // 4c. prompts/list + prompts/get ($0 agent-native)
  const promptsList = await (await postMcp({ jsonrpc: '2.0', id: 23, method: 'prompts/list' })).json();
  assert.deepEqual(
    promptsList.result.prompts.map((p) => p.name),
    ['compile_belief_ir', 'embody_persona'],
  );
  const promptGet = await (
    await postMcp({
      jsonrpc: '2.0',
      id: 24,
      method: 'prompts/get',
      params: { name: 'compile_belief_ir', arguments: { text: 'Move fast and break things.' } },
    })
  ).json();
  assert.match(promptGet.result.messages[0].content.text, /dogmaticon_verify_and_score/);

  // 5. tools/call -> dogmaticon_presets ($0)
  const presetsRes = await postMcp({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'dogmaticon_presets', arguments: {} },
  });
  const presetsData = await presetsRes.json();
  assert.equal(presetsData.result.isError, false);
  assert.ok(presetsData.result.structuredContent.personas.length >= 21);

  // 6. tools/call -> dogmaticon_persona_chat with BYOK passthrough
  const chatRes = await postMcp(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'dogmaticon_persona_chat',
        arguments: { personaId: 'socrates', message: 'What is justice?' },
      },
    },
    { 'X-Dogmaticon-Api-Key': 'sk-agent-byok' },
  );
  const chatData = await chatRes.json();
  assert.equal(chatData.result.isError, false);
  assert.match(chatData.result.content[0].text, /Socrates: Test the premise/);
  assert.equal(capturedByok?.apiKey, 'sk-agent-byok');

  // 7. resources/list & resources/read
  const resList = await (await postMcp({ jsonrpc: '2.0', id: 5, method: 'resources/list' })).json();
  assert.equal(resList.result.resources.length, 2);
  const resRead = await (
    await postMcp({
      jsonrpc: '2.0',
      id: 6,
      method: 'resources/read',
      params: { uri: 'dogmaticon://presets' },
    })
  ).json();
  assert.equal(resRead.result.contents[0].mimeType, 'application/json');

  // 8. /llms.txt
  const llmsRes = await app.request('https://dogmaticon.org/llms.txt', { method: 'GET' }, env);
  assert.equal(llmsRes.status, 200);
  const llmsText = await llmsRes.text();
  assert.match(llmsText, /https:\/\/dogmaticon\.org\/mcp/);
});
