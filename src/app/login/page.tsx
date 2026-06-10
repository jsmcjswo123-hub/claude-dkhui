'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Mode = 'login' | 'signup'

const AUTH_ERROR_MAP: Record<string, string> = {
  'Invalid login credentials': '이메일 또는 비밀번호가 올바르지 않습니다.',
  'Email not confirmed': '이메일 인증이 필요합니다. 받은 편지함을 확인해 주세요.',
  'User already registered': '이미 가입된 이메일입니다. 로그인해 주세요.',
  'Password should be at least 6 characters': '비밀번호는 6자 이상이어야 합니다.',
  'signup disabled': '현재 회원가입이 불가합니다. 관리자에게 문의하세요.',
  'Email rate limit exceeded': '잠시 후 다시 시도해 주세요.',
  'over_email_send_rate_limit': '이메일 발송 한도를 초과했습니다. 잠시 후 시도해 주세요.',
}

function toKoreanError(msg: string): string {
  for (const [key, value] of Object.entries(AUTH_ERROR_MAP)) {
    if (msg.includes(key)) return value
  }
  return msg
}

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  function switchMode(m: Mode) {
    setMode(m)
    setError('')
    setSuccessMsg('')
    setPassword('')
    setConfirmPassword('')
  }

  const pwMatch = confirmPassword.length > 0 && password === confirmPassword
  const pwMismatch = confirmPassword.length > 0 && password !== confirmPassword

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (mode === 'signup') {
      if (password.length < 6) {
        setError('비밀번호는 6자 이상이어야 합니다.')
        return
      }
      if (password !== confirmPassword) {
        setError('비밀번호가 일치하지 않습니다.')
        return
      }
    }

    setLoading(true)

    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setError(toKoreanError(error.message))
        setLoading(false)
      } else if (data.session) {
        // Supabase 이메일 인증 비활성화 시 즉시 로그인
        router.push('/')
        router.refresh()
      } else {
        setSuccessMsg('인증 메일을 발송했습니다. 이메일을 확인한 뒤 로그인해 주세요.')
        switchMode('login')
        setLoading(false)
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError(toKoreanError(error.message))
        setLoading(false)
      } else {
        router.push('/')
        router.refresh()
      }
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-white">
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-8">

        {/* 로고 */}
        <div className="mb-10 text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-brand-blue flex items-center justify-center shadow-lg">
            <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-brand-blue">헬스업</h1>
          <p className="text-sm text-gray-500 mt-1">동국제강 50일 건강 챌린지</p>
        </div>

        <div className="w-full max-w-sm">
          {/* 탭 스위처 */}
          <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
            {(['login', 'signup'] as Mode[]).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === m ? 'bg-white text-brand-blue shadow-sm' : 'text-gray-500'
                }`}
              >
                {m === 'login' ? '로그인' : '회원가입'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* 이메일 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">이메일</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="example@dongkuk.com"
                required
                autoComplete="email"
                inputMode="email"
                className="input-field"
              />
            </div>

            {/* 비밀번호 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">비밀번호</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="6자 이상 입력"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 p-1"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* 비밀번호 확인 (회원가입 전용) */}
            {mode === 'signup' && (
              <div className="animate-fade-in">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">비밀번호 확인</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="비밀번호 재입력"
                    required
                    autoComplete="new-password"
                    className={`input-field pr-11 transition-colors ${
                      pwMismatch ? 'border-red-400 focus:ring-red-400' :
                      pwMatch ? 'border-green-400 focus:ring-green-400' : ''
                    }`}
                  />
                  {confirmPassword.length > 0 && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {pwMatch ? (
                        <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                    </div>
                  )}
                </div>
                {pwMismatch && (
                  <p className="text-xs text-brand-red mt-1 ml-1">비밀번호가 일치하지 않습니다.</p>
                )}
                {pwMatch && (
                  <p className="text-xs text-green-600 mt-1 ml-1">비밀번호가 일치합니다.</p>
                )}
              </div>
            )}

            {/* 에러 / 성공 메시지 */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-brand-red text-sm rounded-xl px-4 py-3 flex items-start gap-2">
                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="bg-blue-50 border border-blue-200 text-brand-blue text-sm rounded-xl px-4 py-3 flex items-start gap-2">
                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'signup' && pwMismatch)}
              className="btn-primary w-full"
            >
              {loading ? (
                <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : mode === 'login' ? '로그인' : '가입하기'}
            </button>
          </form>
        </div>
      </div>

      <p className="text-center text-xs text-gray-400 pb-8">© 2026 동국제강 헬스업</p>
    </div>
  )
}
