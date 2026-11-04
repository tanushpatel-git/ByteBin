const { ChatGroq } = require('@langchain/groq');
const { GoogleGenerativeAIEmbeddings } = require('@langchain/google-genai');

function getChatModel() {
  return new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b',
    temperature: 0.2,
  });
}

function getEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001',
    outputDimensionality: 768,
  });
}

async function embedTexts(texts) {
  const emb = getEmbeddings();
  return emb.embedDocuments(texts);
}

async function embedQuery(text) {
  const emb = getEmbeddings();
  return emb.embedQuery(text);
}

async function chatWithUsage(messages) {
  const model = getChatModel();
  const res = await model.invoke(messages);
  return {
    content: typeof res.content === 'string' ? res.content : JSON.stringify(res.content),
    usage: res.usage_metadata ?? res.response_metadata?.tokenUsage ?? null,
  };
}

async function chat(messages) {
  const { content } = await chatWithUsage(messages);
  return content;
}

module.exports = { getChatModel, getEmbeddings, embedTexts, embedQuery, chat, chatWithUsage };