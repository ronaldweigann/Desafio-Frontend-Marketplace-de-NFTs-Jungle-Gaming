export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await request.json()
    return typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}