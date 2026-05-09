import "server-only";

import OpenAI from "openai";

const clients = new Map<number | undefined, OpenAI>();

export function getOpenAIClient(timeout?: number): OpenAI {
  const cached = clients.get(timeout);
  if (cached) {
    return cached;
  }

  const client = new OpenAI(timeout ? { timeout } : undefined);
  clients.set(timeout, client);
  return client;
}
