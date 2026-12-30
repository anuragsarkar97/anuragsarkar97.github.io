// Scores calibrated on synthetic English speech. Personal entries stay in this tab.
export const scores = {"engineering": 1.8, "workplace": 2.4, "custom": 1.8};
export const terms = {
  "engineering": [
    "Kubernetes",
    "Docker",
    "Terraform",
    "GitHub",
    "GitLab",
    "Redis",
    "Kafka",
    "Postgres",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "DynamoDB",
    "Snowflake",
    "Datadog",
    "Elasticsearch",
    "Prometheus",
    "Grafana",
    "Nginx",
    "Python",
    "JavaScript",
    "TypeScript",
    "React",
    "Node.js",
    "GraphQL",
    "gRPC",
    "WebSocket",
    "WebAssembly",
    "Linux",
    "AWS",
    "Azure",
    "GCP",
    "EC2",
    "S3",
    "Lambda",
    "CloudFront",
    "OpenAI",
    "ChatGPT",
    "PyTorch",
    "API",
    "SDK",
    "SQL",
    "GPU",
    "CPU",
    "JSON"
  ],
  "workplace": [
    "Jira",
    "Confluence",
    "Slack",
    "Notion",
    "Figma",
    "Zoom",
    "Webex",
    "Salesforce",
    "Workday",
    "Zendesk",
    "SharePoint",
    "OneDrive",
    "Microsoft",
    "Google",
    "Atlassian",
    "LinkedIn",
    "Okta",
    "ServiceNow",
    "DocuSign",
    "HubSpot",
    "Dropbox",
    "Asana",
    "Trello",
    "Miro",
    "DevOps",
    "FinOps",
    "GitHub",
    "SRE",
    "HR",
    "IT",
    "OKR",
    "KPI",
    "SLA",
    "SLO",
    "PTO",
    "CEO",
    "CTO",
    "CFO",
    "VP",
    "QA",
    "PRD",
    "QBR",
    "CRM",
    "ERP"
  ]
};

// The decoder gets the technical spelling. Only complete forms are shortened.
export const aiTerms = {
  MLP: ['multilayer perceptron', 'multi layer perceptron'],
  LLM: ['large language model'],
  SLM: ['small language model'],
  VLM: ['vision language model'],
  NLP: ['natural language processing'],
  ML: ['machine learning'],
  AI: ['artificial intelligence'],
  CNN: ['convolutional neural network'],
  RNN: ['recurrent neural network'],
  DNN: ['deep neural network'],
  LSTM: ['long short term memory'],
  GAN: ['generative adversarial network'],
  VAE: ['variational autoencoder'],
  MoE: ['mixture of experts'],
  RAG: ['retrieval augmented generation'],
  RLHF: ['reinforcement learning from human feedback'],
  SFT: ['supervised fine tuning', 'supervised finetuning'],
  LoRA: ['low rank adaptation'],
  QAT: ['quantization aware training', 'quantisation aware training'],
  ASR: ['automatic speech recognition'],
  TTS: ['text to speech'],
  STT: ['speech to text'],
  WER: ['word error rate'],
  OCR: ['optical character recognition'],
  BPE: ['byte pair encoding'],
  GPT: ['generative pretrained transformer', 'generative pre trained transformer'],
  TPU: ['tensor processing unit'],
  CUDA: [],
  ONNX: [],
  MLOps: ['machine learning operations']
};
terms.engineering.push(...Object.keys(aiTerms));

// A personal entry can supply a preferred spelling and one spoken equivalent.
// Reject ambiguous input instead of interpreting arbitrary text as a pattern.
const validName = /^[A-Za-z0-9][A-Za-z0-9 '.+#&\/-]{0,59}$/;
export function makeVocabulary(profile, input, shorten = false) {
  const list = [], aliases = [], seen = new Set();
  let count = 0, invalid = 0;
  function add(name) {
    const key = name.toLowerCase();
    if (!seen.has(key)) list.push(name);
    seen.add(key);
  }
  if (!Object.hasOwn(scores, profile)) return {list, aliases, score: 0, count, invalid};
  const rows = new Set();
  for (const line of input.split(/\r?\n/)) {
    const row = line.trim().replace(/\s+/g, ' ');
    if (!row || rows.has(row.toLowerCase())) continue;
    rows.add(row.toLowerCase());
    const pair = row.split('=').map(s => s.trim());
    if (pair.length > 2 || !pair.every(s => validName.test(s)) || count >= 20) {
      invalid++;
      continue;
    }
    count++;
    pair.forEach(add);
    if (pair.length === 2) aliases.push([pair[1], pair[0]]);
  }
  for (const name of terms[profile] || []) add(name);
  return {list, score: scores[profile], profile, shorten, aliases, count, invalid};
}

const plurals = new Set(['MLP','LLM','SLM','VLM','CNN','RNN','DNN','LSTM','GAN','VAE','GPT','TPU','GPU','CPU','API','SDK']);
const initialisms = ['LLM','MLP','SLM','VLM','NLP','CNN','RNN','DNN','LSTM','VAE',
  'RLHF','SFT','QAT','ASR','TTS','STT','WER','OCR','BPE','GPT','TPU','GPU','CPU','API','SDK'];
const spelling = new Map();
for (const name of initialisms) {
  spelling.set(name.toLowerCase(), name);
  // Accept split token groups such as "LL M", "L LM", and "M. L. P.".
  for (let mask = 1; mask < 1 << (name.length - 1); mask++) {
    let form = name[0];
    for (let i = 1; i < name.length; i++) {
      form += (mask & (1 << (i-1)) ? ' ' : '') + name[i];
    }
    // Avoid treating ordinary words like "as" as an acronym prefix.
    if (/\b(AS|WE|ER|PI)\b/.test(form)) continue;
    spelling.set(form.toLowerCase(), name);
  }
}
for (const l of ['l','el','ell']) {
  for (const other of ['l','el','ell']) {
    for (const m of ['m','em']) spelling.set(l+' '+other+' '+m, 'LLM');
  }
  for (const m of ['m','em']) {
    for (const p of ['p','pee']) spelling.set(m+' '+l+' '+p, 'MLP');
  }
}

function normalized(text) {
  return text.toLowerCase().replace(/(?:\.\s*|[\s‐‑–-]+)/gu, ' ');
}
function escapeLiteral(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export function captionFormatter({profile, aliases = [], shorten = false} = {}) {
  const forms = new Map();
  if (profile === 'engineering') {
    for (const [spoken, name] of spelling) {
      forms.set(spoken, name);
      if (plurals.has(name)) forms.set(spoken+'s', name+'s');
    }
    if (shorten) {
      for (const [name, phrases] of Object.entries(aiTerms)) {
        for (const phrase of phrases) {
          forms.set(phrase, name);
          if (plurals.has(name)) forms.set(phrase+'s', name+'s');
        }
      }
    }
  }
  if (!forms.size && !aliases.length) return text => text;
  const alternatives = [...forms.keys()].sort((a,b) => b.length-a.length)
    .map(key => key.split(' ').map(escapeLiteral).join('(?:\\.\\s*|[\\s‐‑–-]+)'));
  // Personal aliases match literal complete phrases and take priority.
  const personal = new Map(aliases.map(([from,to]) => [from.toLowerCase(),to]));
  const custom = [...personal.keys()].sort((a,b) => b.length-a.length).map(escapeLiteral);
  const pattern = new RegExp('(?<![\\p{L}\\p{N}_])(?:' + [...custom,...alternatives].join('|') +
    ')(?![\\p{L}\\p{N}_])', 'giu');
  return text => {
    const formatted = text.replace(pattern, s => personal.get(s.toLowerCase()) ?? forms.get(normalized(s)) ?? s);
    if (profile !== 'engineering' || !shorten) return formatted;
    // A large language model becomes an LLM when we use its spoken initials.
    return formatted.replace(/\b([Aa]) (?=(?:LLM|MLP|SLM|NLP|RNN|LSTM|RLHF|SFT|STT|ML)\b)/g, '$1n ');
  };
}
