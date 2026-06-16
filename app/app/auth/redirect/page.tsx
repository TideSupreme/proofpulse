'use client'

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTideCloak } from '@tidecloak/nextjs';

export default function RedirectPage() {
  const { authenticated, isInitializing, logout } = useTideCloak()
  const router = useRouter()

  // Handles redirect when middleware detects token expiry
  useEffect(() => {
    const doLogOut = async () => {
      logout();
    }

    const params = new URLSearchParams(window.location.search);
    const auth = params.get("auth");

    if (auth === "failed") {
      sessionStorage.setItem("tokenExpired", "true");
      doLogOut();
    }
  }, [])

  useEffect(() => {
    if (!isInitializing) {
      router.push(authenticated ? '/home' : '/')
    }
  }, [authenticated, isInitializing, router])

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={markStyle}>PP</div>
        <h1 style={{ margin: '16px 0 8px', letterSpacing: '-0.04em' }}>ProofPulse is verifying Tide…</h1>
        <p style={{ margin: 0, color: '#61706A' }}>Finishing the threshold-authenticated handoff, then sending you to the audit console.</p>
      </div>
    </div>
  )
}

const containerStyle: React.CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '1rem',
  color: '#141414',
  background: 'linear-gradient(135deg, #F7F3EA 0%, #E7F7F0 100%)',
}

const cardStyle: React.CSSProperties = {
  width: 'min(460px, calc(100% - 32px))',
  background: '#FFFFFF',
  borderRadius: 24,
  padding: 32,
  textAlign: 'center',
  boxShadow: '0 24px 80px rgba(20,20,20,0.12)',
}

const markStyle: React.CSSProperties = {
  width: 54,
  height: 54,
  borderRadius: 18,
  background: '#083D35',
  color: '#F5B84B',
  display: 'grid',
  placeItems: 'center',
  fontWeight: 900,
  margin: '0 auto',
}
