const OpenAI = require('openai');

const DEFAULT_BASE_URL = 'https://www.1llm.ai/v1';

const OneLLM = function ({ apiKey, baseURL, ...rest }) {
  const onellm = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL || DEFAULT_BASE_URL,
    ...rest,
  });

  return onellm;
};

module.exports = OneLLM;
