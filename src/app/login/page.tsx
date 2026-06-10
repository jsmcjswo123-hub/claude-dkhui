'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setError(error.message)
      } else {
        setMessage('이메일 인증 링크를 발송했습니다. 이메일을 확인해 주세요.')
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError('이메일 또는 비밀번호가 올바르지 않습니다.')
      } else {
        router.push('/')
        router.refresh()
      }
    }
    setLoading(false)
  }

  return (
    <div className="min-h-dvh flex flex-col bg-white">
      {/* 헤더 영역 */}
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

        {/* 폼 */}
        <div className="w-full max-w-sm">
          <h2 className="text-xl font-bold text-gray-900 mb-6 text-center">
            {isSignUp ? '회원가입' : '로그인'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="example@dongkuk.com"
                required
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={isSignUp ? '6자 이상 입력' : '비밀번호 입력'}
                required
                minLength={6}
                className="input-field"
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-brand-red text-sm rounded-xl px-4 py-3">
                {error}
              </div>
            )}
            {message && (
              <div className="bg-blue-50 border border-blue-200 text-brand-blue text-sm rounded-xl px-4 py-3">
                {message}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? (
                <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                isSignUp ? '가입하기' : '로그인'
              )}
            </button>
          </form>

          <button
            onClick={() => { setIsSignUp(!isSignUp); setError(''); setMessage('') }}
            className="w-full mt-4 text-sm text-gray-500 text-center py-2"
          >
            {isSignUp
              ? '이미 계정이 있으신가요? 로그인'
              : '계정이 없으신가요? 회원가입'}
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-gray-400 pb-8">
        © 2026 동국제강 헬스업
      </p>
    </div>
  )
}
