'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { addTimestampOverlay, dataURLtoBlob } from '@/lib/utils'
import type { CertType } from '@/types'

interface Props {
  certType: CertType
  dayNumber: number
  nickname: string
  userId: string
  alreadyCertified: boolean
  onSuccess: () => void
}

export default function CertificationCapture({
  certType, dayNumber, nickname, userId, alreadyCertified, onSuccess,
}: Props) {
  const [preview, setPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  const label = certType === 'start' ? '운동 시작' : '운동 종료'
  const color = certType === 'start' ? 'btn-primary' : 'btn-red'
  const bgColor = certType === 'start' ? 'bg-brand-blue-muted' : 'bg-brand-red-muted'
  const textColor = certType === 'start' ? 'text-brand-blue' : 'text-brand-red'

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')

    const reader = new FileReader()
    reader.onload = async (ev) => {
      const raw = ev.target?.result as string
      try {
        const stamped = await addTimestampOverlay(raw, certType, nickname, dayNumber)
        setPreview(stamped)
      } catch {
        setPreview(raw)
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleUpload() {
    if (!preview) return
    setUploading(true)
    setError('')

    try {
      const blob = dataURLtoBlob(preview)
      const fileName = `${userId}/${certType}_day${dayNumber}_${Date.now()}.jpg`

      const { error: storageErr } = await supabase.storage
        .from('workout-photos')
        .upload(fileName, blob, { contentType: 'image/jpeg', upsert: false })
      if (storageErr) throw storageErr

      const { data: urlData } = supabase.storage
        .from('workout-photos')
        .getPublicUrl(fileName)

      const { error: dbErr } = await supabase
        .from('workout_certifications')
        .insert({
          user_id: userId,
          day_number: dayNumber,
          cert_type: certType,
          image_url: urlData.publicUrl,
          certified_at: new Date().toISOString(),
        })
      if (dbErr) throw dbErr

      setPreview(null)
      onSuccess()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '업로드 중 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  if (alreadyCertified) {
    return (
      <div className={`${bgColor} rounded-2xl p-4 flex items-center gap-3`}>
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
          certType === 'start' ? 'bg-brand-blue' : 'bg-brand-red'
        }`}>
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div>
          <p className={`font-semibold ${textColor}`}>{label} 인증 완료</p>
          <p className="text-xs text-gray-500">{dayNumber}일차 인증이 기록되었습니다.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {preview ? (
        <div className="space-y-3 animate-fade-in">
          <div className="relative rounded-2xl overflow-hidden bg-black">
            <img src={preview} alt="인증 사진 미리보기" className="w-full object-contain max-h-72" />
            <button
              onClick={() => { setPreview(null); if (inputRef.current) inputRef.current.value = '' }}
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center"
            >
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-xs text-gray-400 text-center">타임스탬프가 자동으로 추가되었습니다.</p>
          {error && (
            <div className="bg-red-50 border border-red-200 text-brand-red text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}
          <button onClick={handleUpload} disabled={uploading} className={`${color} w-full`}>
            {uploading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : `${label} 인증 등록`}
          </button>
        </div>
      ) : (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => inputRef.current?.click()}
            className={`${color} w-full`}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {label} 인증 사진 촬영
          </button>
        </>
      )}
    </div>
  )
}
