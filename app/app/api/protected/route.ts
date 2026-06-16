import { NextRequest, NextResponse } from 'next/server'
import { verifyTideCloakToken } from '@tidecloak/nextjs/server'
import tcConfig from '../../../tidecloak.json'

const ALLOWED_ROLE = 'offline_access'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authHeader = request.headers.get('authorization')
  if (!authHeader) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing token' },
      { status: 401 }
    )
  }

  const [scheme, token] = authHeader.split(' ')
  if (!token || (scheme !== 'Bearer' && scheme !== 'DPoP')) {
    return NextResponse.json(
      { error: 'Unauthorized: Invalid token scheme' },
      { status: 401 }
    )
  }

  try {
    const user = await verifyTideCloakToken(tcConfig, token, [ALLOWED_ROLE]) as Record<string, any>

    if (!user) {
      return NextResponse.json(
        { error: 'Forbidden: Invalid token or insufficient role' },
        { status: 403 }
      )
    }
    return NextResponse.json(
      { vuid: user.vuid, userkey: user.tideuserkey },
      { status: 200 }
    )
  } catch (err) {
    console.error('Token verification failed:', err)
    return NextResponse.json(
      { error: 'Tide token verification failed' },
      { status: 401 }
    )
  }
}
