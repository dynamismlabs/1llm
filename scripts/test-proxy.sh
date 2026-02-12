#!/usr/bin/env bash
# Test script for 1LLM API proxy → OpenAI
#
# Usage:
#   ./test-proxy.sh <your-1llm-api-key>
#
# Example:
#   ./test-proxy.sh 1llm_a1b2c3d4e5f6...

set -euo pipefail

API_KEY="${1:?Usage: ./test-proxy.sh <1llm-api-key>}"
BASE_URL="${2:-http://localhost:3000}"

echo "=== 1. List available models ==="
echo ""
curl -s "${BASE_URL}/api/v1/models" \
  -H "Authorization: Bearer ${API_KEY}" | jq .

echo ""
echo "=== 2. Non-streaming chat completion (openai/gpt-5-mini) ==="
echo ""
curl -s "${BASE_URL}/api/v1/chat/completions" \
  -H "Authorization: Bearer ${API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "openai/gpt-5-mini",
    "messages": [
      {"role": "user", "content": "Say hello in exactly 5 words."}
    ],
    "max_tokens": 50,
    "temperature": 0
  }' | jq .

echo ""
echo "=== 3. Streaming chat completion (openai/gpt-5-mini) ==="
echo ""
curl -sN "${BASE_URL}/api/v1/chat/completions" \
  -H "Authorization: Bearer ${API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "openai/gpt-5-mini",
    "messages": [
      {"role": "user", "content": "Count from 1 to 5."}
    ],
    "max_tokens": 50,
    "temperature": 0,
    "stream": true
  }'

echo ""
echo ""
echo "=== Done ==="
