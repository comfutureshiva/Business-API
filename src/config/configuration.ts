export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  database: { url: process.env.DATABASE_URL },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'change-me',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '900s',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '30d',
  },
  whatsapp: {
    provider: process.env.WA_PROVIDER ?? 'meta',
    token: process.env.WA_API_TOKEN,
    phoneNumberId: process.env.WA_PHONE_NUMBER_ID,
  },
  psp: {
    provider: process.env.PSP_PROVIDER ?? 'razorpay',
    keyId: process.env.PSP_KEY_ID,
    keySecret: process.env.PSP_KEY_SECRET,
  },
  llm: {
    provider: process.env.LLM_PROVIDER ?? 'anthropic',
    apiKey: process.env.LLM_API_KEY,
    modelStrong: process.env.LLM_MODEL_STRONG ?? 'claude-strong',
    modelSmall: process.env.LLM_MODEL_SMALL ?? 'claude-small',
  },
});
