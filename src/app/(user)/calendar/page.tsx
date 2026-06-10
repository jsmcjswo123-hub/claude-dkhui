'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getCurrentDayNumber, getDayDate } from '@/lib/utils'
import type { WorkoutCertification, ChallengeConfig } from '@/types'

export default function CalendarPage() {
  const supabase = createClient()
  const [config, setConfig] = useState<ChallengeConfig | null>(null)
  const [certs, setCerts] = useState<WorkoutCertification[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  useEffect(() => {
    async function fetch() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const [configRes, certsRes] = await Promise.all([
        supabase.from('challenge_config').select('*').eq('id', 1).single(),
        supabase.from('workout_certifications')
          .select('*')
          .eq('user_id', user.id)
          .order('certified_at', { ascending: true }),
      ])

      setConfig(configRes.data)
      setCerts(certsRes.data ?? [])
      setLoading(false)
    }
    fetch()
  }, [supabase])

  if (loading || !config) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const currentDay = getCurrentDayNumber(config.start_date)
  const certsByDay = new Map<number, WorkoutCertification[]>()
  certs.forEach(c => {
    const arr = certsByDay.get(c.day_number) ?? []
    arr.push(c)
    certsByDay.set(c.day_number, arr)
  })

  const completedCount = Array.from(certsByDay.entries()).filter(([, cs]) =>
    cs.some(c => c.cert_type === 'start') && cs.some(c => c.cert_type === 'end')
  ).length

  const selectedCerts = selectedDay ? (certsByDay.get(selectedDay) ?? []) : []

  function getDayStatus(day: number) {
    const cs = certsByDay.get(day) ?? []
    const hasStart = cs.some(c => c.cert_type === 'start')
    const hasEnd = cs.some(c => c.cert_type === 'end')
    if (hasStart && hasEnd) return 'complete'
    if (hasStart || hasEnd) return 'partial'
    if (day < currentDay) return 'missed'
    if (day === currentDay) return 'today'
    return 'future'
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white px-5 pt-14 pb-4 border-b border-gray-100">
        <h1 className="text-xl font-bold text-gray-900 mb-1">챌린지 캘린더</h1>
        <p className="text-sm text-gray-500">{config.name}</p>
      </div>

      {/* 진행 요약 */}
      <div className="px-4 py-4">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-600">전체 진행률</span>
            <span className="text-sm font-bold text-brand-blue">{completedCount} / 50일</span>
          </div>
          <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
            <div
              className="bg-brand-red h-3 rounded-full transition-all duration-700"
              style={{ width: `${(completedCount / 50) * 100}%` }}
            />
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-400">
            <span>시작</span>
            <span>완료 {completedCount}일</span>
            <span>50일 완주</span>
          </div>
        </div>
      </div>

      {/* 범례 */}
      <div className="px-4 flex gap-4 text-xs text-gray-500 mb-3">
        {[
          { color: 'bg-brand-red', label: '완료' },
          { color: 'bg-yellow-400', label: '부분 인증' },
          { color: 'bg-brand-blue', label: '오늘' },
          { color: 'bg-gray-200', label: '미인증' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded-full ${item.color}`} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {/* 50일 달력 그리드 */}
      <div className="px-4 pb-4">
        <div className="card">
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 50 }, (_, i) => i + 1).map(day => {
              const status = getDayStatus(day)
              const isSelected = selectedDay === day
              const date = getDayDate(config.start_date, day)
              const isWeekend = date.getDay() === 0 || date.getDay() === 6

              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(selectedDay === day ? null : day)}
                  className={`
                    aspect-square rounded-full flex flex-col items-center justify-center text-xs font-bold
                    transition-all active:scale-90
                    ${isSelected ? 'ring-2 ring-offset-1 ring-brand-blue scale-110' : ''}
                    ${status === 'complete' ? 'bg-brand-red text-white' : ''}
                    ${status === 'partial' ? 'bg-yellow-400 text-white' : ''}
                    ${status === 'today' ? 'bg-brand-blue text-white' : ''}
                    ${status === 'missed' ? 'bg-gray-200 text-gray-400' : ''}
                    ${status === 'future' ? 'bg-gray-100 text-gray-300' : ''}
                  `}
                >
                  <span className="leading-none">{day}</span>
                  {status === 'complete' && (
                    <div className="w-1 h-1 rounded-full bg-white/80 mt-0.5" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* 선택된 날짜 상세 */}
        {selectedDay && (
          <div className="card mt-3 animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900">{selectedDay}일차</h3>
              <span className="text-xs text-gray-400">
                {getDayDate(config.start_date, selectedDay).toLocaleDateString('ko-KR', {
                  month: 'long', day: 'numeric', weekday: 'short',
                })}
              </span>
            </div>

            {selectedCerts.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-2">인증 기록이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {(['start', 'end'] as const).map(type => {
                  const cert = selectedCerts.find(c => c.cert_type === type)
                  return cert ? (
                    <div key={type} className="flex items-center gap-3">
                      <img
                        src={cert.image_url}
                        alt={type === 'start' ? '시작 인증' : '종료 인증'}
                        className="w-14 h-14 rounded-xl object-cover"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {type === 'start' ? '운동 시작' : '운동 종료'}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(cert.certified_at).toLocaleTimeString('ko-KR', {
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="ml-auto">
                        <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                          <svg className="w-3.5 h-3.5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div key={type} className="flex items-center gap-3 opacity-40">
                      <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center">
                        <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                            d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                        </svg>
                      </div>
                      <p className="text-sm text-gray-400">{type === 'start' ? '시작 인증' : '종료 인증'} 없음</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
