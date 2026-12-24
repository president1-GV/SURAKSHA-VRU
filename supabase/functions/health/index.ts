import { withSupabase } from 'npm:@supabase/server@1'

export default {
  fetch: withSupabase({ auth: 'none' }, async (req) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    }

    return Response.json({
      status: 'ok',
      service: 'suraksha-vru-edge',
      timestamp: new Date().toISOString(),
    })
  }),
}
