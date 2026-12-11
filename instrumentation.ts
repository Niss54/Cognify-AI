// Keep native PDF, canvas and database imports out of the Edge module graph.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const studio = await import('./lib/server/studio-boot');
    await studio.register();
  }
}
