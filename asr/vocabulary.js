// Scores calibrated on synthetic English speech. Personal entries stay in this tab.
export const scores = {"systems": 1.8, "companies": 1.1, "engineering": 1.8, "workplace": 2.4, "custom": 1.8};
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

// Curated for architecture discussions and meetings. No contacts or directory needed.
terms.systems = [
  'distributed systems', 'consensus', 'Raft', 'Paxos', 'quorum', 'leader election',
  'replication', 'replica', 'partition tolerance', 'eventual consistency',
  'strong consistency', 'linearizability', 'serializability', 'causal consistency',
  'read repair', 'vector clock', 'Lamport clock', 'logical clock', 'split brain',
  'consistent hashing', 'sharding', 'partitioning', 'hot partition', 'failover',
  'fencing token', 'gossip protocol', 'heartbeat', 'idempotency', 'idempotent',
  'backpressure', 'rate limiting', 'load balancing', 'circuit breaker',
  'exponential backoff', 'jitter', 'tail latency', 'throughput', 'fanout',
  'write ahead log', 'two phase commit', 'distributed transaction', 'deadlock',
  'optimistic locking', 'deduplication', 'compaction', 'tombstone', 'cache invalidation',
  'cache miss', 'cache hit', 'message queue', 'event streaming', 'event sourcing',
  'exactly once', 'at least once', 'at most once', 'dead letter queue', 'API gateway',
  'service mesh', 'microservices', 'observability', 'distributed tracing', 'autoscaling',
  'CAP theorem', 'CRDT', 'WAL', 'MVCC', 'ACID', 'CQRS', 'CDC', 'TTL', 'RPC',
  'gRPC', 'HTTP', 'TCP', 'UDP', 'DNS', 'CDN', 'API', 'SLA', 'SLO', 'SLI', 'QPS',
  'Kafka', 'ZooKeeper', 'Redis', 'Cassandra', 'PostgreSQL', 'MySQL', 'MongoDB',
  'DynamoDB', 'CockroachDB', 'Spanner', 'Bigtable', 'etcd', 'RabbitMQ', 'Pulsar',
  'Flink', 'Spark', 'Elasticsearch', 'Kubernetes', 'Docker', 'Envoy', 'Nginx', 'Istio',
  'AWS', 'Azure', 'GCP', 'S3', 'EC2', 'Terraform', 'Datadog', 'Grafana', 'Prometheus'
];
terms.companies = [
  'Microsoft', 'Google', 'Alphabet', 'Apple', 'Amazon', 'Meta', 'Netflix', 'NVIDIA',
  'Intel', 'AMD', 'Qualcomm', 'Broadcom', 'Cisco', 'Samsung', 'TSMC', 'IBM', 'Oracle',
  'SAP', 'Adobe', 'Salesforce', 'ServiceNow', 'Atlassian', 'Workday', 'HubSpot',
  'OpenAI', 'Anthropic', 'DeepMind', 'Hugging Face', 'Databricks', 'Snowflake',
  'Cloudflare', 'Confluent', 'Red Hat', 'HashiCorp', 'MongoDB', 'Datadog', 'GitHub',
  'GitLab', 'LinkedIn', 'Figma', 'Slack', 'Zoom', 'Dropbox', 'Uber', 'Airbnb',
  'Tesla', 'Spotify', 'Shopify', 'Stripe', 'PayPal', 'Visa', 'Mastercard', 'Block',
  'Walmart', 'JPMorgan Chase', 'Goldman Sachs', 'Accenture', 'Deloitte', 'Infosys',
  'Wipro', 'TCS', 'HCLTech', 'Tech Mahindra', 'Cognizant', 'Reliance', 'Jio',
  'Airtel', 'Flipkart', 'Swiggy', 'Zomato', 'Razorpay', 'PhonePe', 'Paytm',
  'Zoho', 'Freshworks', 'Meesho', 'Zerodha', 'CRED', 'Ola', 'Nykaa'
];

// A personal entry can supply a preferred spelling and one spoken equivalent.
// Reject ambiguous input instead of interpreting arbitrary text as a pattern.
const validName = /^[A-Za-z0-9][A-Za-z0-9 '.+#&\/-]{0,59}$/;
export function makeVocabulary(profile, input, shorten = false, includeCompanies = false) {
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
  const companies = profile === 'companies' ||
    (includeCompanies && ['systems','engineering','workplace'].includes(profile));
  if (companies) terms.companies.forEach(add);
  return {list, score: scores[profile], profile, companies, shorten, aliases, count, invalid};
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
// Limit display aliases to distinctive spellings. Common words such as
// "apple", "stripe", "raft" and "cap" retain the recognizer's own casing.
const systemNames = {
  'zoo keeper':'ZooKeeper', 'zookeeper':'ZooKeeper', 'cockroach db':'CockroachDB',
  'dynamo db':'DynamoDB', 'mongo db':'MongoDB', 'rabbit mq':'RabbitMQ',
  'postgre sql':'PostgreSQL', 'back pressure':'backpressure', 'fail over node':'failover node',
  'g rpc':'gRPC', 'grpc':'gRPC', 'g r p c':'gRPC', 'cap theorem':'CAP theorem',
  'c a p theorem':'CAP theorem', 'w a l':'WAL', 'a c i d':'ACID', 'e c two':'EC2',
  'two phase commit':'two-phase commit'
};
const companyNames = {
  'open ai':'OpenAI', 'openai':'OpenAI', 'deep mind':'DeepMind', 'deepmind':'DeepMind',
  'git hub':'GitHub', 'github':'GitHub', 'git lab':'GitLab', 'gitlab':'GitLab',
  'data bricks':'Databricks', 'databricks':'Databricks', 'cloud flare':'Cloudflare',
  'cloudflare':'Cloudflare', 'nvidia':'NVIDIA', 'flip kart':'Flipkart', 'flip cart':'Flipkart',
  'flipkart':'Flipkart', 'razor pay':'Razorpay', 'razorpay':'Razorpay',
  'phone pe':'PhonePe', 'phone pay':'PhonePe', 'phonepe':'PhonePe',
  'pay pal':'PayPal', 'paypal':'PayPal', 'paytm':'Paytm', 'fresh works':'Freshworks',
  'linkedin':'LinkedIn', 'servicenow':'ServiceNow', 'hubspot':'HubSpot'
};
function addNames(forms, names, acronyms) {
  for (const [key,value] of Object.entries(names)) forms.set(key, value);
  for (const key of acronyms) {
    forms.set(key.toLowerCase(), key);
    forms.set([...key.toLowerCase()].join(' '), key);
  }
}
export function captionFormatter({profile, companies, aliases = [], shorten = false} = {}) {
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
  if (profile === 'systems') {
    addNames(forms, systemNames, ['CRDT','MVCC','CQRS','CDC','TTL','RPC','HTTP','TCP','UDP','DNS','CDN','API','SLA','SLO','SLI','QPS','AWS','GCP']);
  }
  if (companies) addNames(forms, companyNames, ['IBM','AMD','TCS','TSMC']);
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
