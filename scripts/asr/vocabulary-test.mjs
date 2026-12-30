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
