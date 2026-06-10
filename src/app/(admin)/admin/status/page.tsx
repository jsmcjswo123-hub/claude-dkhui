'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { exportCSV } from '@/lib/utils'
import type { UserCertSummary, BMIGroup } from '@/types'

type Filter = 'all' | 'certified' | 'notCertified'

export default function AdminStatusPage() {
  const supabase = createClient()
  const [users, setUsers] = useState<UserCertSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [groupFilter, setGroupFilter] = useState<BMIGroup | 'all'>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetch() {
      const { data } = await supabase
        .from('user_cert_summary')
        .select('*')
        .order('completed_days', { ascending: false })
      setUsers(data ?? [])
      setLoading(false)
    }
    fetch()
  }, [supabase])

  const filtered = users.filter(u => {
    if (filter === 'certified' && !u.certified_today) return false
    if (filter === 'notCertified' && u.certified_today) return false
    if (groupFilter !== 'all' && u.bmi_group !== groupFilter) return false
    if (search && !u.nickname?.includes(search) && !u.email.includes(search)) return false
    return true
  })

  const totalCertifiedToday = users.filter(u => u.certified_today).length

  function handleExportCSV() {
    const rows = filtered.map(u => ({
      닉네임: u.nickname ?? '',
      이메일: u.email,
      그룹: u.bmi_group ?? '',
      총인증일수: u.completed_days,
      오늘인증: u.certified_today ? 'O' : 'X',
      시작체중: u.start_weight ?? '',
      현재체중: u.current_weight ?? '',
      감량kg: u.weight_loss_kg ?? '',
      감량율: u.weight_loss_pct ? `${u.weight_loss_pct}%` : '',
    }))
    exportCSV(rows, `헬스업_인증현황_${new Date().toISOString().slice(0, 10)}.csv`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-brand-blue px-5 pt-14 pb-5 text-white">
        <h1 className="text-xl font-bold mb-1">전체 인증 현황</h1>
        <p className="text-blue-200 text-sm">총 {users.length}명 참여 중</p>

        {/* 요약 카드 */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          {[
            { label: '전체 참여', value: users.length, unit: '명' },
            { label: '오늘 인증', value: totalCertifiedToday, unit: '명' },
            { label: '미인증', value: users.length - totalCertifiedToday, unit: '명' },
          ].map(item => (
            <div key={item.label} className="bg-white/15 rounded-xl p-3 text-center">
              <p className="text-2xl font-black">{item.value}</p>
              <p className="text-xs text-blue-200">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* 검색 */}
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="닉네임 또는 이메일 검색"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>

        {/* 필터 */}
        <div className="flex gap-2 flex-wrap">
          {(['all', 'certified', 'notCertified'] as Filter[]).map(f => (
            <button key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === f ? 'bg-brand-blue text-white' : 'bg-white text-gray-500 border border-gray-200'
              }`}>
              {f === 'all' ? '전체' : f === 'certified' ? '오늘 인증' : '미인증'}
            </button>
          ))}
          {(['all', 'A', 'B', 'C'] as (BMIGroup | 'all')[]).map(g => (
            <button key={g}
              onClick={() => setGroupFilter(g)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                groupFilter === g ? 'bg-brand-red text-white' : 'bg-white text-gray-500 border border-gray-200'
              }`}>
              {g === 'all' ? '전체 그룹' : `${g}그룹`}
            </button>
          ))}
        </div>

        {/* CSV 다운로드 + 결과 수 */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">{filtered.length}명</span>
          <button onClick={handleExportCSV} className="flex items-center gap-1.5 text-sm text-brand-blue font-semibold">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            CSV 다운로드
          </button>
        </div>

        {/* 목록 */}
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((user, idx) => (
              <div key={user.id} className="card flex items-center gap-3">
                {/* 순위 */}
                <span className="text-xs font-bold text-gray-300 w-5 text-center flex-shrink-0">
                  {idx + 1}
                </span>
                {/* 아바타 */}
                {user.profile_image_url ? (
                  <img src={user.profile_image_url} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-gray-500">{user.nickname?.[0] ?? '?'}</span>
                  </div>
                )}
                {/* 정보 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <p className="font-semibold text-gray-900 text-sm truncate">{user.nickname ?? '-'}</p>
                    {user.bmi_group && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                        user.bmi_group === 'A' ? 'badge-group-a' :
                        user.bmi_group === 'B' ? 'badge-group-b' : 'badge-group-c'
                      }`}>{user.bmi_group}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 truncate">{user.email}</p>
                </div>
                {/* 인증 현황 */}
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    user.certified_today
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-brand-red'
                  }`}>
                    {user.certified_today ? '오늘 인증' : '미인증'}
                  </span>
                  <span className="text-xs text-gray-500">
                    <span className="font-bold text-brand-blue">{user.completed_days}</span>
                    <span className="text-gray-400">/50일</span>
                  </span>
                </div>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="text-center py-10 text-gray-400 text-sm">
                해당하는 참여자가 없습니다.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
