'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  calcBMI,
  getBMIGroup,
  getBMIGroupLabel,
  getBMIGroupDescription,
  getBMIDetail,
  getBMIPercent,
  dataURLtoBlob,
} from '@/lib/utils'
import type { Profile } from '@/types'

type NicknameStatus = 'idle' | 'checking' | 'ok' | 'duplicate' | 'short' | 'unchanged'

const BMI_ZONES = [
  { width: 14, color: 'bg-blue-400' },
  { width: 18, color: 'bg-green-500' },
  { width: 8,  color: 'bg-amber-400' },
  { width: 20, color: 'bg-orange-500' },
  { width: 40, color: 'bg-red-600' },
]

export default function ProfilePage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [nickname, setNickname] = useState('')
  const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('idle')
  const [nicknameMsg, setNicknameMsg] = useState('')

  const [profilePreview, setProfilePreview] = useState<string | null>(null)
  const [profileFile, setProfileFile] = useState<File | null>(null)

  const [currentWeight, setCurrentWeight] = useState('')

  // 프로필 로드
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (data) {
        setProfile(data)
        setNickname(data.nickname ?? '')
        setProfilePreview(data.profile_image_url)
        setCurrentWeight(data.current_weight ? String(data.current_weight) : '')
      }
      setLoading(false)
    }
    load()
  }, [supabase, router])

  // 닉네임 중복 확인 (디바운스 500ms)
  useEffect(() => {
    if (!profile) return

    if (nickname.trim() === profile.nickname) {
      setNicknameStatus('unchanged')
      setNicknameMsg('')
      return
    }
    if (nickname.trim().length < 2) {
      setNicknameStatus(nickname.length > 0 ? 'short' : 'idle')
      setNicknameMsg(nickname.length > 0 ? '닉네임은 2자 이상 입력해주세요.' : '')
      return
    }

    setNicknameStatus('checking')
    setNicknameMsg('')

    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('nickname', nickname.trim())
        .maybeSingle()

      if (data) {
        setNicknameStatus('duplicate')
        setNicknameMsg('이미 사용 중인 닉네임입니다.')
      } else {
        setNicknameStatus('ok')
        setNicknameMsg('사용 가능한 닉네임입니다.')
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [nickname, profile, supabase])

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setProfileFile(file)
    const reader = new FileReader()
    reader.onload = ev => setProfilePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    if (!profile) return
    if (nicknameStatus === 'duplicate') { setError('닉네임을 확인해주세요.'); return }
    if (nicknameStatus === 'short') { setError('닉네임은 2자 이상 입력해주세요.'); return }

    const newWeight = currentWeight ? Number(currentWeight) : null
    if (newWeight !== null && (newWeight < 30 || newWeight > 300)) {
      setError('올바른 체중을 입력해주세요. (30~300kg)')
      return
    }

    setSaving(true)
    setError('')
    setSuccessMsg('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      let profileImageUrl = profile.profile_image_url

      // 프로필 사진 변경
      if (profileFile && profilePreview) {
        const ext = profileFile.name.split('.').pop() ?? 'jpg'
        const path = `${user.id}/profile.${ext}`
        const blob = dataURLtoBlob(profilePreview)
        const { error: uploadErr } = await supabase.storage
          .from('profile-photos')
          .upload(path, blob, { contentType: profileFile.type, upsert: true })
        if (!uploadErr) {
          const { data } = supabase.storage.from('profile-photos').getPublicUrl(path)
          profileImageUrl = `${data.publicUrl}?t=${Date.now()}`
        }
      }

      // BMI 그룹 재계산 (체중 변경 시)
      let bmiGroup = profile.bmi_group
      if (newWeight && profile.height) {
        const newBMI = calcBMI(profile.height, newWeight)
        bmiGroup = getBMIGroup(newBMI)
      }

      const updates: Partial<Profile> = {
        nickname: nickname.trim(),
        profile_image_url: profileImageUrl,
        bmi_group: bmiGroup,
      }
      if (newWeight !== null) updates.current_weight = newWeight

      const { error: updateErr } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
      if (updateErr) throw updateErr

      // 체중 변경 시 weight_records에도 기록
      if (newWeight !== null && newWeight !== profile.current_weight) {
        await supabase.from('weight_records').upsert({
          user_id: user.id,
          weight: newWeight,
          recorded_date: new Date().toISOString().slice(0, 10),
        }, { onConflict: 'user_id,recorded_date' })
      }

      setProfile(prev => prev ? { ...prev, ...updates } : prev)
      setProfileFile(null)
      setNicknameStatus('unchanged')
      setSuccessMsg('프로필이 저장되었습니다.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  // BMI 계산 (현재 입력값 or 프로필값 기준)
  const displayWeight = currentWeight ? Number(currentWeight) : profile?.current_weight
  const bmi = displayWeight && profile?.height
    ? calcBMI(profile.height, displayWeight)
    : null
  const bmiGroup = bmi ? getBMIGroup(bmi) : profile?.bmi_group ?? null
  const bmiDetail = bmi ? getBMIDetail(bmi) : null
  const bmiPercent = bmi ? getBMIPercent(bmi) : null

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (!profile) return null

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white px-5 pt-14 pb-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="p-1 -ml-1 text-gray-600">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold text-gray-900">프로필 설정</h1>
      </div>

      <div className="px-4 py-5 space-y-4">
        {/* 프로필 사진 */}
        <div className="card flex flex-col items-center gap-3 py-6">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="relative w-24 h-24 rounded-full overflow-hidden bg-gray-100 active:scale-95 transition-all"
          >
            {profilePreview ? (
              <img src={profilePreview} alt="프로필" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-brand-blue-muted">
                <span className="text-3xl font-black text-brand-blue">
                  {profile.nickname?.[0] ?? '?'}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          <p className="text-xs text-gray-400">{profile.email}</p>
        </div>

        {/* 닉네임 */}
        <div className="card space-y-3">
          <h3 className="font-semibold text-gray-900">닉네임</h3>
          <div className="relative">
            <input
              type="text"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              maxLength={10}
              className={`input-field pr-10 transition-colors ${
                nicknameStatus === 'duplicate' || nicknameStatus === 'short'
                  ? 'border-red-400 focus:ring-red-400'
                  : nicknameStatus === 'ok'
                  ? 'border-green-400 focus:ring-green-400'
                  : ''
              }`}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {nicknameStatus === 'checking' && (
                <span className="inline-block w-4 h-4 border-2 border-brand-blue border-t-transparent rounded-full animate-spin" />
              )}
              {nicknameStatus === 'ok' && (
                <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
          </div>
          {nicknameMsg && (
            <p className={`text-xs ${
              nicknameStatus === 'ok' ? 'text-green-600' : 'text-brand-red'
            }`}>{nicknameMsg}</p>
          )}
        </div>

        {/* 현재 체중 업데이트 */}
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">현재 체중</h3>
            <div className="flex gap-3 text-xs text-gray-500">
              <span>시작: <strong className="text-gray-700">{profile.start_weight ?? '-'}kg</strong></span>
              {profile.start_weight && displayWeight && (
                <span className={`font-semibold ${
                  displayWeight < profile.start_weight ? 'text-green-600' : 'text-brand-red'
                }`}>
                  {displayWeight < profile.start_weight ? '▼' : '▲'}
                  {Math.abs(displayWeight - profile.start_weight).toFixed(1)}kg
                </span>
              )}
            </div>
          </div>
          <div className="relative">
            <input
              type="number"
              value={currentWeight}
              onChange={e => setCurrentWeight(e.target.value)}
              placeholder={`현재: ${profile.current_weight ?? '-'}kg`}
              min="30" max="300" step="0.1"
              inputMode="decimal"
              className="input-field pr-12"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">kg</span>
          </div>
        </div>

        {/* BMI 정보 */}
        {bmi && bmiDetail && bmiPercent !== null && (
          <div className="card space-y-3 animate-fade-in">
            <h3 className="font-semibold text-gray-900">BMI 분석</h3>

            <div className={`rounded-xl border p-3 ${bmiDetail.bgColor} ${bmiDetail.borderColor}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">BMI 지수</p>
                  <p className={`text-3xl font-black ${bmiDetail.textColor}`}>{bmi}</p>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${bmiDetail.bgColor} ${bmiDetail.textColor} ${bmiDetail.borderColor}`}>
                    {bmiDetail.label}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="relative h-3 rounded-full overflow-hidden flex">
                {BMI_ZONES.map((zone, i) => (
                  <div key={i} className={`${zone.color} h-full`} style={{ width: `${zone.width}%` }} />
                ))}
                <div
                  className="absolute top-0 h-full w-1 bg-white shadow-md rounded-full transition-all duration-500"
                  style={{ left: `calc(${bmiPercent}% - 2px)` }}
                />
              </div>
            </div>

            {bmiGroup && (
              <div className={`rounded-xl p-3 border flex items-center gap-3 ${
                bmiGroup === 'A' ? 'bg-red-50 border-red-200' :
                bmiGroup === 'B' ? 'bg-brand-blue-muted border-brand-blue/20' :
                'bg-green-50 border-green-200'
              }`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-black flex-shrink-0 ${
                  bmiGroup === 'A' ? 'bg-brand-red text-white' :
                  bmiGroup === 'B' ? 'bg-brand-blue text-white' :
                  'bg-green-600 text-white'
                }`}>{bmiGroup}</div>
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{getBMIGroupLabel(bmiGroup)}</p>
                  <p className="text-xs text-gray-500">{getBMIGroupDescription(bmiGroup)}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 에러 / 성공 */}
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
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-xl px-4 py-3 flex items-start gap-2">
            <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
            <span>{successMsg}</span>
          </div>
        )}

        {/* 저장 버튼 */}
        <button
          onClick={handleSave}
          disabled={saving || nicknameStatus === 'duplicate' || nicknameStatus === 'short'}
          className="btn-primary w-full"
        >
          {saving ? (
            <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : '저장하기'}
        </button>

        {/* 로그아웃 */}
        <button
          onClick={handleSignOut}
          className="w-full py-3 text-sm font-semibold text-gray-400 border border-gray-200 rounded-xl active:scale-95 transition-all"
        >
          로그아웃
        </button>
      </div>
    </div>
  )
}
