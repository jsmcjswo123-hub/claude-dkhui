'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { UserCertSummary, ChallengeConfig, BMIGroup } from '@/types'

export default function AdminRankingsPage() {
  const supabase = createClient()
  const [users, setUsers] = useState<UserCertSummary[]>([])
  const [config, setConfig] = useState<ChallengeConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [groupFilter, setGroupFilter] = useState<BMIGroup | 'all'>('all')
  const [sortBy, setSortBy] = useState<'weight_loss_pct' | 'weight_loss_kg' | 'completed_days'>('weight_loss_pct')

  useEffect(() => {
    async function fetch() {
      const [usersRes, configRes] = await Promise.all([
        supabase.from('user_cert_summary').select('*'),
        supabase.from('challenge_config').select('*').eq('id', 1).single(),
      ])
      setUsers(usersRes.data ?? [])
      setConfig(configRes.data)
      setLoading(false)
    }
    fetch()
  }, [supabase])

  const filtered = users
    .filter(u => groupFilter === 'all' || u.bmi_group === groupFilter)
    .sort((a, b) => {
      if (sortBy === 'weight_loss_pct') return (b.weight_loss_pct ?? 0) - (a.weight_loss_pct ?? 0)
      if (sortBy === 'weight_loss_kg') return (b.weight_loss_kg ?? 0) - (a.weight_loss_kg ?? 0)
      return b.completed_days - a.completed_days
    })

  const totalLossKg = users.reduce((sum, u) => sum + Math.max(0, u.weight_loss_kg ?? 0), 0)
  const donationPerKg = config?.donation_per_kg ?? 10000
  const totalDonation = totalLossKg * donationPerKg

  const medalColors = ['text-yellow-500', 'text-gray-400', 'text-amber-600']
  const medalEmojis = ['🥇', '🥈', '🥉']

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-brand-blue px-5 pt-14 pb-5 text-white">
        <h1 className="text-xl font-bold mb-1">현재 순위</h1>
        <p className="text-blue-200 text-sm">체중 감량 기준</p>

        {/* 기부 예상 금액 */}
        <div className="mt-4 bg-white/10 rounded-2xl p-4">
          <p className="text-blue-200 text-xs mb-1">전체 감량 합계</p>
          <div className="flex items-end gap-2 mb-3">
            <span className="text-3xl font-black">{totalLossKg.toFixed(1)}</span>
            <span className="text-blue-200 mb-1">kg</span>
          </div>
          <div className="border-t border-white/20 pt-3">
            <p className="text-blue-200 text-xs mb-1">
              기부 예상 금액 ({donationPerKg.toLocaleString()}원/kg)
            </p>
            <p className="text-2xl font-black">
              {totalDonation.toLocaleString()}
              <span className="text-base font-normal text-blue-200 ml-1">원</span>
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* 정렬 + 그룹 필터 */}
        <div className="space-y-2">
          <div className="flex gap-2">
            {([
              ['weight_loss_pct', '감량률'],
              ['weight_loss_kg', '감량 kg'],
              ['completed_days', '인증일수'],
            ] as [typeof sortBy, string][]).map(([key, label]) => (
              <button key={key}
                onClick={() => setSortBy(key)}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  sortBy === key ? 'bg-brand-blue text-white' : 'bg-white text-gray-500 border border-gray-200'
                }`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {(['all', 'A', 'B', 'C'] as (BMIGroup | 'all')[]).map(g => (
              <button key={g}
                onClick={() => setGroupFilter(g)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  groupFilter === g ? 'bg-brand-red text-white' : 'bg-white text-gray-500 border border-gray-200'
                }`}>
                {g === 'all' ? '전체' : `${g}그룹`}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((user, idx) => {
              const donation = Math.max(0, (user.weight_loss_kg ?? 0)) * donationPerKg
              const isMedal = idx < 3
              return (
                <div key={user.id} className={`card flex items-center gap-3 ${isMedal ? 'border-l-4' : ''} ${
                  idx === 0 ? 'border-yellow-400' : idx === 1 ? 'border-gray-300' : idx === 2 ? 'border-amber-500' : ''
                }`}>
                  {/* 순위 */}
                  <div className="w-8 text-center flex-shrink-0">
                    {isMedal ? (
                      <span className="text-xl">{medalEmojis[idx]}</span>
                    ) : (
                      <span className="text-sm font-bold text-gray-400">{idx + 1}</span>
                    )}
                  </div>

                  {/* 아바타 */}
                  {user.profile_image_url ? (
                    <img src={user.profile_image_url} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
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
                    <div className="flex gap-3 text-xs text-gray-500">
                      <span>
                        {user.start_weight ?? '-'}kg → {user.current_weight ?? '-'}kg
                      </span>
                    </div>
                  </div>

                  {/* 감량 수치 */}
                  <div className="flex flex-col items-end flex-shrink-0">
                    <span className={`text-base font-black ${(user.weight_loss_kg ?? 0) > 0 ? 'text-brand-red' : 'text-gray-400'}`}>
                      {(user.weight_loss_pct ?? 0) > 0 ? '-' : ''}{Math.abs(user.weight_loss_pct ?? 0).toFixed(1)}%
                    </span>
                    <span className="text-xs text-gray-500">
                      -{Math.max(0, user.weight_loss_kg ?? 0).toFixed(1)}kg
                    </span>
                    {donation > 0 && (
                      <span className="text-[10px] text-green-600 font-semibold">
                        ≈{donation.toLocaleString()}원
                      </span>
                    )}
                  </div>
                </div>
              )
            })}

            {filtered.length === 0 && (
              <div className="text-center py-10 text-gray-400 text-sm">
                해당 그룹에 참여자가 없습니다.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
