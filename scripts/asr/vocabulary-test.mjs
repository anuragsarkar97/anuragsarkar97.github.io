import assert from 'node:assert/strict';
import {makeVocabulary, captionFormatter, terms} from '../../asr/vocabulary.js';
const format = (key, input = '', shorten = false) =>
  captionFormatter(makeVocabulary(key, input, shorten));
const engineering = format('engineering');
const short = format('engineering', '', true);
assert.equal(terms.engineering.length,74);
assert.equal(new Set(terms.engineering).size,74);
assert.equal(engineering('L L M, LL M, L.L.M, L LM and ell ell em.'),'LLM, LLM, LLM, LLM and LLM.');
assert.equal(engineering('mlp, M LP, M-L-P and em el pee.'),'MLP, MLP, MLP and MLP.');
assert.equal(engineering('A large language model uses M L Ps.'),'A large language model uses MLPs.');
assert.equal(short('Large language models, multi-layer perceptrons and a multilayer perceptron.'),'LLMs, MLPs and an MLP.');
assert.equal(short('Machine learning operations and deep neural networks.'),'MLOps and DNNs.');
assert.equal(short('Retrieval-augmented generation, speech to text, and text-to-speech.'),'RAG, STT, and TTS.');
assert.equal(short('A large language model uses a multilayer perceptron.'),'An LLM uses an MLP.');
const negative = 'L L, M L, a large language, 10 ml, newMLP2, a pi, L L Maya, a rag and a language model.';
assert.equal(short(negative),negative);
for(const k of ['','workplace','custom']){
  const t='We use machine learning, L L M and M L P.';
  assert.equal(format(k,'',true)(t),t);
}
const personal = format('custom','Northstar = North Star\nOrbit = Team Seven\nCPlus = C++');
assert.equal(personal('North Star, Team Seven and C++.'),'Northstar, Orbit and CPlus.');
assert.equal(personal('North Stars and Team Seventeen'),'North Stars and Team Seventeen');
assert.equal(format('engineering','Atlas = large language model',true)('Large Language Model.'),'Atlas.');
assert.equal(format('','Atlas = Project One')('Project One'),'Project One');
const names=Array.from({length:21},(_,i)=>'Team'+i+' = group '+i).join('\n');
const hints=makeVocabulary('engineering',names+'\nBad = = invalid');
assert.equal(hints.count,20);
assert.equal(hints.invalid,2);
assert.equal(hints.list.length,114);
assert(hints.list.includes('LLM') && hints.list.includes('MLOps'));
assert.equal(format('engineering','LLM\nllm')('M L P'),'MLP');
console.log('Vocabulary, partial spellings, full terms, limits and profile isolation passed.');

const systems = makeVocabulary('systems', names, false, true);
assert.equal(terms.systems.length, 113);
assert.equal(terms.companies.length, 80);
assert.equal(systems.list.length, 231);
assert(systems.list.includes('Prometheus') && systems.list.includes('Nykaa'));
assert.equal(systems.list.filter(t => t === 'Datadog').length, 1);
assert(systems.list.length <= 256);
assert(Buffer.byteLength(systems.list.join('\n')) < 8192);
const combined = captionFormatter(systems);
assert.equal(combined('C R D T, r p c and G R P C.'), 'CRDT, RPC and gRPC.');
assert.equal(combined('Open AI uses Git Hub, Cloud Flare and Dynamo DB.'), 'OpenAI uses GitHub, Cloudflare and DynamoDB.');
assert.equal(combined('Razor Pay, Phone Pe, T C S, flip kart.'), 'Razorpay, PhonePe, TCS, Flipkart.');
assert.equal(combined('Group 19 runs Zoo Keeper.'), 'Team19 runs ZooKeeper.');
assert.equal(format('systems', 'Atlas = Zoo Keeper')('Zoo Keeper'), 'Atlas');
const common='The apple, the raft, a stripe, the cap, a snowflake and a spanner.';
assert.equal(combined(common), common);
assert.equal(format('systems')('Flip Kart and Git Hub'),'Flip Kart and Git Hub');
assert.equal(format('companies')('Flip Kart and Git Hub'),'Flipkart and GitHub');
assert.equal(format('companies')('ZOO KEEPER'),'ZOO KEEPER');
for(const profile of ['off','custom','']){
  const v=makeVocabulary(profile,'',false,true);
  assert.equal(v.list.length,0);
  assert.equal(captionFormatter(v)('Open AI and G R P C'),'Open AI and G R P C');
}
for(const profile of ['systems','engineering','workplace']){
  const v=makeVocabulary(profile,'',false,true);
  assert(v.list.includes('Razorpay'));
  assert.equal(captionFormatter(v)('I B M and Razor Pay'), 'IBM and Razorpay');
}
console.log('Distributed systems, company names, combined profiles and ordinary-word checks passed.');
assert.equal(combined('The W A L and the C A P theorem.'),'The WAL and the CAP theorem.');
assert.equal(combined('The wall and the acid.'),'The wall and the acid.');
