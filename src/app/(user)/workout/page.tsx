'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { getCurrentDayNumber } from '@/lib/utils'
import CertificationCapture from '@/components/CertificationCapture'
import type { Profile, WorkoutCertification, ChallengeConfig } from '@/types'

export default function WorkoutPage() {
  const supabase = createClient()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [config, setConfig] = useState<ChallengeConfig | null>(null)
  const [todayCerts, setTodayCerts] = useState<WorkoutCertification[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [profileRes, configRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('challenge_config').select('*').eq('id', 1).single(),
    ])

    setProfile(profileRes.data)
    setConfig(configRes.data)

    if (configRes.data) {
      const dayNum = getCurrentDayNumber(configRes.data.start_date)
      const { data: certs } = await supabase
        .from('workout_certifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('day_number', dayNum)
      setTodayCerts(certs ?? [])
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (!profile || !config) return null

  const dayNumber = getCurrentDayNumber(config.start_date)
  const startCert = todayCerts.find(c => c.cert_type === 'start')
  const endCert = todayCerts.find(c => c.cert_type === 'end')
  const progress = ((dayNumber - 1) / 50) * 100

  const groupColor = profile.bmi_group === 'A'
    ? 'text-brand-red bg-red-50'
    : profile.bmi_group === 'B'
    ? 'text-brand-blue bg-brand-blue-muted'
    : 'text-green-700 bg-green-50'

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-brand-blue px-5 pt-14 pb-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-blue-200 text-sm">안녕하세요,</p>
            <h1 className="text-xl font-bold">{profile.nickname}</h1>
          </div>
          <Link href="/profile" className="active:scale-95 transition-all">
            {profile.profile_image_url ? (
              <img src={profile.profile_image_url} alt="프로필" className="w-11 h-11 rounded-full object-cover border-2 border-white/30" />
            ) : (
              <div className="w-11 h-11 rounded-full bg-blue-400/30 flex items-center justify-center">
                <span className="text-lg font-bold">{profile.nickname?.[0] ?? '?'}</span>
              </div>
            )}
          </Link>
        </div>

        {/* 진행 링 */}
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex-shrink-0">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="7" />
              <circle
                cx="40" cy="40" r="34" fill="none"
                stroke="white" strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 34}`}
                strokeDashoffset={`${2 * Math.PI * 34 * (1 - progress / 100)}`}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-black leading-none">{dayNumber}</span>
              <span className="text-[10px] text-blue-200">일차</span>
            </div>
          </div>
          <div className="flex-1">
            <p className="text-blue-100 text-sm mb-1">{config.name}</p>
            <div className="bg-white/20 rounded-full h-2 mb-1">
              <div
                className="bg-white rounded-full h-2 transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-blue-200 text-xs">{dayNumber} / 50일 진행 중</p>
          </div>
        </div>
      </div>

      <div className="px-4 py-5 space-y-4">
        {/* 그룹 배지 */}
        <div className="card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
              <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                  d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <p className="text-xs text-gray-400">내 그룹</p>
              <p className="font-semibold text-gray-900">{profile.bmi_group ?? '-'} 그룹</p>
            </div>
          </div>
          <span className={`text-xs font-bold px-3 py-1 rounded-full ${groupColor}`}>
            BMI {profile.bmi_group ?? '-'}
          </span>
        </div>

        {/* 오늘의 인증 */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-brand-red animate-pulse-ring" />
            <h2 className="font-bold text-gray-900">{dayNumber}일차 오늘 인증</h2>
          </div>

          <CertificationCapture
            certType="start"
            dayNumber={dayNumber}
            nickname={profile.nickname ?? ''}
            userId={profile.id}
            alreadyCertified={!!startCert}
            onSuccess={fetchData}
          />
          <CertificationCapture
            certType="end"
            dayNumber={dayNumber}
            nickname={profile.nickname ?? ''}
            userId={profile.id}
            alreadyCertified={!!endCert}
            onSuccess={fetchData}
          />

          {startCert && endCert && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-green-700 font-semibold text-sm">오늘 인증 완료! 수고하셨습니다.</p>
            </div>
          )}
        </div>

        {/* 시작 체중 / 현재 체중 */}
        <div className="grid grid-cols-2 gap-3">
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">시작 체중</p>
            <p className="text-2xl font-bold text-gray-900">
              {profile.start_weight ? `${profile.start_weight}` : '-'}
              <span className="text-sm font-normal text-gray-500"> kg</span>
            </p>
          </div>
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">현재 체중</p>
            <p className="text-2xl font-bold text-brand-blue">
              {profile.current_weight ? `${profile.current_weight}` : '-'}
              <span className="text-sm font-normal text-gray-500"> kg</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
