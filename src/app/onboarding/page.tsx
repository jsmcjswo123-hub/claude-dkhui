'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { calcBMI, getBMIGroup, getBMIGroupLabel, dataURLtoBlob } from '@/lib/utils'

type Step = 1 | 2 | 3

export default function OnboardingPage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<Step>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [nickname, setNickname] = useState('')
  const [profilePreview, setProfilePreview] = useState<string | null>(null)
  const [profileFile, setProfileFile] = useState<File | null>(null)
  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')

  const bmi = height && weight ? calcBMI(Number(height), Number(weight)) : null
  const bmiGroup = bmi ? getBMIGroup(bmi) : null

  function handleProfileImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setProfileFile(file)
    const reader = new FileReader()
    reader.onload = ev => setProfilePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  async function handleFinish() {
    if (!height || !weight) { setError('키와 체중을 입력해주세요.'); return }
    setLoading(true)
    setError('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      let profileImageUrl: string | null = null

      if (profileFile) {
        const ext = profileFile.name.split('.').pop() ?? 'jpg'
        const path = `${user.id}/profile.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from('profile-photos')
          .upload(path, profileFile, { upsert: true })
        if (!uploadErr) {
          const { data } = supabase.storage.from('profile-photos').getPublicUrl(path)
          profileImageUrl = data.publicUrl
        }
      }

      const finalBMI = calcBMI(Number(height), Number(weight))
      const group = getBMIGroup(finalBMI)

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          nickname,
          profile_image_url: profileImageUrl,
          height: Number(height),
          start_weight: Number(weight),
          current_weight: Number(weight),
          bmi_group: group,
          is_setup_complete: true,
        })
        .eq('id', user.id)

      if (updateErr) throw updateErr
      router.push('/workout')
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-white flex flex-col">
      {/* 진행 표시 */}
      <div className="flex gap-1.5 px-6 pt-12 pb-6">
        {([1, 2, 3] as Step[]).map(s => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-all ${s <= step ? 'bg-brand-blue' : 'bg-gray-200'}`}
          />
        ))}
      </div>

      <div className="flex-1 px-6 pb-8">
        {/* Step 1: 닉네임 */}
        {step === 1 && (
          <div className="animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">닉네임을 설정해주세요</h2>
            <p className="text-gray-500 mb-8">챌린지에서 사용할 이름입니다.</p>
            <input
              type="text"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              placeholder="닉네임 입력 (2~10자)"
              maxLength={10}
              className="input-field mb-3"
            />
            <p className="text-xs text-gray-400">{nickname.length}/10자</p>
          </div>
        )}

        {/* Step 2: 프로필 사진 */}
        {step === 2 && (
          <div className="animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">프로필 사진</h2>
            <p className="text-gray-500 mb-8">선택 사항입니다. 나중에 변경할 수 있어요.</p>

            <div className="flex flex-col items-center gap-4">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-28 h-28 rounded-full border-3 border-dashed border-gray-300 flex flex-col items-center justify-center overflow-hidden bg-gray-50 active:scale-95 transition-all"
              >
                {profilePreview ? (
                  <img src={profilePreview} alt="프로필" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <svg className="w-8 h-8 text-gray-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span className="text-xs text-gray-400">사진 선택</span>
                  </>
                )}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfileImageChange} />
              {profilePreview && (
                <button onClick={() => { setProfilePreview(null); setProfileFile(null) }}
                  className="text-sm text-gray-400 underline">사진 제거</button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: 신체 정보 */}
        {step === 3 && (
          <div className="animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">신체 정보 입력</h2>
            <p className="text-gray-500 mb-8">그룹 배정 및 목표 체중 산출에 사용됩니다.</p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">키 (cm)</label>
                <input
                  type="number"
                  value={height}
                  onChange={e => setHeight(e.target.value)}
                  placeholder="예: 170"
                  min="100" max="250"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">시작 체중 (kg)</label>
                <input
                  type="number"
                  value={weight}
                  onChange={e => setWeight(e.target.value)}
                  placeholder="예: 75.5"
                  min="30" max="300" step="0.1"
                  className="input-field"
                />
              </div>
            </div>

            {bmi && bmiGroup && (
              <div className="card bg-brand-blue-muted border border-brand-blue/20">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-brand-blue/70 mb-1">BMI 지수</p>
                    <p className="text-3xl font-bold text-brand-blue">{bmi}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500 mb-1">배정 그룹</p>
                    <span className={`text-2xl font-black ${
                      bmiGroup === 'A' ? 'text-brand-red' :
                      bmiGroup === 'B' ? 'text-brand-blue' : 'text-green-600'
                    }`}>{bmiGroup} 그룹</span>
                    <p className="text-xs text-gray-500 mt-0.5">{getBMIGroupLabel(bmiGroup)}</p>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="mt-4 bg-red-50 border border-red-200 text-brand-red text-sm rounded-xl px-4 py-3">
                {error}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <div className="px-6 pb-10 space-y-3">
        {step < 3 ? (
          <button
            onClick={() => {
              if (step === 1 && nickname.trim().length < 2) {
                setError('닉네임을 2자 이상 입력해주세요.')
                return
              }
              setError('')
              setStep((step + 1) as Step)
            }}
            disabled={step === 1 && nickname.trim().length < 2}
            className="btn-primary w-full"
          >
            다음
          </button>
        ) : (
          <button onClick={handleFinish} disabled={loading} className="btn-primary w-full">
            {loading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : '챌린지 시작하기 🔥'}
          </button>
        )}
        {step > 1 && (
          <button onClick={() => setStep((step - 1) as Step)} className="w-full text-center text-sm text-gray-400 py-2">
            이전으로
          </button>
        )}
      </div>
    </div>
  )
}
