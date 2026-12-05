export default async function globalSetup(): Promise<void> {
  const backendUrl = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:8080';
  const infoRes = await fetch(`${backendUrl}/api/e2e/info`);
  if (!infoRes.ok) {
    throw new Error(`E2E info endpoint returned ${infoRes.status}. Ensure Spring Boot is running with -Dspring-boot.run.profiles=e2e.`);
  }
  const info = (await infoRes.json()) as {
    profile: string;
    provider: string;
    database: string;
    demoPeerUrl: string;
  };
  if (info.profile !== 'e2e') {
    throw new Error(`Expected e2e profile, got '${info.profile}'.`);
  }
  const expectedProvider = process.env.E2E_LIVE === '1' ? 'gemini' : 'stub';
  if (info.provider !== expectedProvider) {
    throw new Error(`Expected LLM provider '${expectedProvider}', got '${info.provider}'.`);
  }
  if (!info.database.includes('a2a_test') && !info.database.includes('a2a_e2e')) {
    throw new Error(`Refusing to run E2E against database '${info.database}'.`);
  }

  const resetRes = await fetch(`${backendUrl}/api/e2e/reset`, { method: 'POST' });
  if (!resetRes.ok) {
    throw new Error(`Failed to reset E2E database state (${resetRes.status}).`);
  }
}
