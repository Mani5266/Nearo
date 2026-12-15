import { createServerClient } from '@supabase/ssr'
import { parseGoogleMapsUrl } from '@/lib/maps-url-parser'

// Vercel serverless handler
export default async function handler(req, res) {
  // A1. POST only
  if (req.method !== 'POST') {
    return res.status(455).json({ error: 'UNSUPPORTED_METHOD', message: 'POST required' })
  }

  try {
    // A2. Auth: require Bearer token, verify server-side with Supabase
    const authHeader = req.headers.authorization || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''

    if (!token) {
      return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Supabase session required' })
    }

    // Create Supabase server client with the token
    const supabase = createServerClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_ANON_KEY,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    )

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Invalid or expired session' })
    }

    // A3. Input validation
    let { url: inputUrl } = req.body
    if (!inputUrl || typeof inputUrl !== 'string') {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'URL parameter required' })
    }

    // A4. SSRF: validate initial URL host (exact hostname, no endsWith)
    let initialHost
    try {
      const initialUrl = new URL(inputUrl)
      initialHost = initialUrl.hostname
    } catch {
      return res.status(400).json({ error: 'INVALID_URL', message: 'Invalid URL format' })
    }

    const ALLOWED_HOSTS = new Set([
      'maps.app.goo.gl',
      'goo.gl',
      'maps.google.com',
      'www.google.com',
      'google.com',
    ])

    function isAllowedHost(hostname) {
      const lower = hostname.toLowerCase()
      if (ALLOWED_HOSTS.has(lower)) return true
      return false
    }

    if (!isAllowedHost(initialHost)) {
      if (initialHost === 'goo.gl' || initialHost === 'maps.app.goo.gl') {
        return res.status(400).json({ error: 'SHORT_LINK', message: 'Unable to read coordinates from this shortened link. Open the link in Google Maps, copy the expanded location URL, or enter latitude and longitude manually.' })
      }
      return res.status(400).json({ error: 'UNSUPPORTED_LINK', message: 'Host not allowed. Only maps.app.goo.gl, goo.gl, and google.com/maps links are supported.' })
    }

    // A5. Parse the URL using the shared parser from src/lib/maps-url-parser
    const parseResult = parseGoogleMapsUrl(inputUrl)

    // Handle short-link signal from the parser
    if (parseResult.reason === 'short-link') {
      return res.status(400).json({ error: 'SHORT_LINK', message: parseResult.message })
    }

    // Handle other parse errors
    if (parseResult.reason && parseResult.reason !== 'ok') {
      return res.status(400).json({ error: parseResult.reason, message: parseResult.message })
    }

    // parseResult.ok === true: we have coordinates
    if (!parseResult.ok) {
      return res.status(400).json({ error: 'NO_COORDINATES', message: 'No coordinates found in the resolved link. The link may point to a place name or plus code.' })
    }

    // Success: return lat, lng, resolvedUrl, source
    const responseBody = {
      lat: parseResult.latitude,
      lng: parseResult.longitude,
      resolvedUrl: inputUrl,
      source: 'url',
    }

    return res.status(200).json(responseBody)
  } catch (error) {
    console.error('resolve-maps-link error:', error)
    const code = error.code || 'UPSTREAM_ERROR'
    const message = error.message || 'Internal server error'
    return res.status(500).json({ error: code, message })
  }
}