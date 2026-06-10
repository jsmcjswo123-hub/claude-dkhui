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

type Step = 1 | 2 | 3
type NicknameStatus = 'idle' | 'checking' | 'ok' | 'duplicate' | 'short'

const BMI_ZONES = [
  { label: '저체중', width: 14, color: 'bg-blue-400' },
  { label: '정상',   width: 18, color: 'bg-green-500' },
  { label: '과체중', width: 8,  color: 'bg-amber-400' },
  { label: '비만',   width: 20, color: 'bg-orange-500' },
  { label: '고도',   width: 40, color: 'bg-red-600' },
]

export default function OnboardingPage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<Step>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [nickname, setNickname] = useState('')
  const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('idle')
  const [nicknameMsg, setNicknameMsg] = useState('')

  const [profilePreview, setProfilePreview] = useState<string | null>(null)
  const [profileFile, setProfileFile] = useState<File | null>(null)

  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')

  // 닉네임 중복 확인 (디바운스 500ms)
  useEffect(() => {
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
  }, [nickname, supabase])

  // BMI 자동 계산
  const bmi = height && weight ? calcBMI(Number(height), Number(weight)) : null
  const bmiGroup = bmi ? getBMIGroup(bmi) : null
  const bmiDetail = bmi ? getBMIDetail(bmi) : null
  const bmiPercent = bmi ? getBMIPercent(bmi) : null

  function handleProfileImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setProfileFile(file)
    const reader = new FileReader()
    reader.onload = ev => setProfilePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  function goNext() {
    setError('')
    if (step === 1 && nicknameStatus !== 'ok') {
      setError('닉네임을 확인해주세요.')
      return
    }
    if (step === 3) { handleFinish(); return }
    setStep((step + 1) as Step)
  }

  async function handleFinish() {
    if (!height || !weight) { setError('키와 체중을 입력해주세요.'); return }
    const h = Number(height)
    const w = Number(weight)
    if (h < 100 || h > 250) { setError('올바른 키를 입력해주세요. (100~250cm)'); return }
    if (w < 30 || w > 300)  { setError('올바른 체중을 입력해주세요. (30~300kg)'); return }

    setLoading(true)
    setError('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      let profileImageUrl: string | null = null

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

      const finalBMI = calcBMI(h, w)
      const group = getBMIGroup(finalBMI)

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          nickname: nickname.trim(),
          profile_image_url: profileImageUrl,
          height: h,
          start_weight: w,
          current_weight: w,
          bmi_group: group,
          is_setup_complete: true,
        })
        .eq('id', user.id)

      if (updateErr) throw updateErr

      router.push('/workout')
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다. 다시 시도해주세요.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-white flex flex-col">
      {/* 진행 바 */}
      <div className="flex gap-1.5 px-6 pt-14 pb-6">
        {([1, 2, 3] as Step[]).map(s => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${s <= step ? 'bg-brand-blue' : 'bg-gray-200'}`}
          />
        ))}
      </div>

      <div className="flex-1 px-6 overflow-y-auto pb-2">

        {/* Step 1: 닉네임 */}
        {step === 1 && (
          <div className="animate-fade-in">
            <p className="text-xs font-semibold text-brand-blue uppercase tracking-wider mb-1">Step 1</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">닉네임 설정</h2>
            <p className="text-gray-500 text-sm mb-8">챌린지에서 사용할 이름을 설정해 주세요.</p>

            <div className="relative">
              <input
                type="text"
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                placeholder="2~10자 입력"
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
                {(nicknameStatus === 'duplicate' || nicknameStatus === 'short') && (
                  <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
            </div>

            <div className="flex justify-between mt-2 px-1">
              <p className={`text-xs ${
                nicknameStatus === 'ok' ? 'text-green-600' :
                nicknameStatus === 'duplicate' || nicknameStatus === 'short' ? 'text-brand-red' :
                'text-gray-400'
              }`}>
                {nicknameMsg || '한글, 영문, 숫자 사용 가능'}
              </p>
              <p className="text-xs text-gray-400">{nickname.length}/10</p>
            </div>
          </div>
        )}

        {/* Step 2: 프로필 사진 */}
        {step === 2 && (
          <div className="animate-fade-in">
            <p className="text-xs font-semibold text-brand-blue uppercase tracking-wider mb-1">Step 2</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">프로필 사진</h2>
            <p className="text-gray-500 text-sm mb-8">선택 사항입니다. 나중에 변경할 수 있어요.</p>

            <div className="flex flex-col items-center gap-5">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="relative w-32 h-32 rounded-full border-2 border-dashed border-gray-300 bg-gray-50 overflow-hidden active:scale-95 transition-all"
              >
                {profilePreview ? (
                  <img src={profilePreview} alt="프로필 미리보기" className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-1 text-gray-400">
                    <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                        d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span className="text-xs">사진 선택</span>
                  </div>
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleProfileImageChange}
              />

              {profilePreview && (
                <button
                  onClick={() => { setProfilePreview(null); setProfileFile(null) }}
                  className="text-sm text-gray-400 underline"
                >
                  사진 제거
                </button>
              )}
              <p className="text-xs text-gray-400">5MB 이하 JPG, PNG, WEBP 파일</p>
            </div>
          </div>
        )}

        {/* Step 3: 신체 정보 + BMI */}
        {step === 3 && (
          <div className="animate-fade-in space-y-5">
            <div>
              <p className="text-xs font-semibold text-brand-blue uppercase tracking-wider mb-1">Step 3</p>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">신체 정보 입력</h2>
              <p className="text-gray-500 text-sm">그룹 배정 및 감량 목표 산출에 사용됩니다.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  키 <span className="text-gray-400 font-normal">(cm)</span>
                </label>
                <input
                  type="number"
                  value={height}
                  onChange={e => setHeight(e.target.value)}
                  placeholder="예: 170"
                  min="100" max="250"
                  inputMode="decimal"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  체중 <span className="text-gray-400 font-normal">(kg)</span>
                </label>
                <input
                  type="number"
                  value={weight}
                  onChange={e => setWeight(e.target.value)}
                  placeholder="예: 75.5"
                  min="30" max="300" step="0.1"
                  inputMode="decimal"
                  className="input-field"
                />
              </div>
            </div>

            {/* BMI 결과 (실시간) */}
            {bmi && bmiDetail && bmiGroup && bmiPercent !== null && (
              <div className="animate-slide-up space-y-3">
                {/* BMI 수치 + 분류 */}
                <div className={`rounded-2xl border p-4 ${bmiDetail.bgColor} ${bmiDetail.borderColor}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">내 BMI 지수</p>
                      <p className={`text-4xl font-black ${bmiDetail.textColor}`}>{bmi}</p>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${bmiDetail.bgColor} ${bmiDetail.textColor} ${bmiDetail.borderColor}`}>
                        {bmiDetail.label}
                      </span>
                      <p className="text-xs text-gray-500 mt-1">범위: {bmiDetail.range}</p>
                    </div>
                  </div>
                  <p className={`text-sm ${bmiDetail.textColor}`}>{bmiDetail.description}</p>
                </div>

                {/* BMI 미터 바 */}
                <div className="card">
                  <p className="text-xs font-medium text-gray-500 mb-2">BMI 구간</p>
                  <div className="relative h-4 rounded-full overflow-hidden flex">
                    {BMI_ZONES.map(zone => (
                      <div key={zone.label} className={`${zone.color} h-full`} style={{ width: `${zone.width}%` }} />
                    ))}
                    {/* 현재 위치 인디케이터 */}
                    <div
                      className="absolute top-0 h-full w-1 bg-white shadow-md rounded-full transition-all duration-500"
                      style={{ left: `calc(${bmiPercent}% - 2px)` }}
                    />
                  </div>
                  <div className="flex justify-between mt-1.5 text-[10px] text-gray-400">
                    <span>15</span><span>18.5</span><span>23</span><span>25</span><span>30</span><span>40</span>
                  </div>
                </div>

                {/* 배정 그룹 */}
                <div className={`rounded-2xl p-4 border ${
                  bmiGroup === 'A' ? 'bg-red-50 border-red-200' :
                  bmiGroup === 'B' ? 'bg-brand-blue-muted border-brand-blue/20' :
                  'bg-green-50 border-green-200'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-black flex-shrink-0 ${
                      bmiGroup === 'A' ? 'bg-brand-red text-white' :
                      bmiGroup === 'B' ? 'bg-brand-blue text-white' :
                      'bg-green-600 text-white'
                    }`}>
                      {bmiGroup}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-sm">{getBMIGroupLabel(bmiGroup)}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{getBMIGroupDescription(bmiGroup)}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-brand-red text-sm rounded-xl px-4 py-3 flex items-start gap-2">
                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
                <span>{error}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <div className="px-6 pt-4 pb-10 space-y-3">
        <button
          onClick={goNext}
          disabled={
            loading ||
            (step === 1 && nicknameStatus !== 'ok') ||
            (step === 3 && (!height || !weight))
          }
          className="btn-primary w-full"
        >
          {loading ? (
            <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : step === 3 ? '챌린지 시작하기 🔥' : '다음'}
        </button>

        {step > 1 && (
          <button onClick={() => { setError(''); setStep((step - 1) as Step) }}
            className="w-full text-center text-sm text-gray-400 py-2">
            이전으로
          </button>
        )}
      </div>
    </div>
  )
}
