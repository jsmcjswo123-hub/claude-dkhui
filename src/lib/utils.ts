import type { BMIGroup } from '@/types'

export function calcBMI(heightCm: number, weightKg: number): number {
  const heightM = heightCm / 100
  return parseFloat((weightKg / (heightM * heightM)).toFixed(1))
}

export function getBMIGroup(bmi: number): BMIGroup {
  if (bmi >= 25) return 'A'
  if (bmi >= 23) return 'B'
  return 'C'
}

export function getBMIGroupLabel(group: BMIGroup | null): string {
  switch (group) {
    case 'A': return 'A그룹 (BMI 25+)'
    case 'B': return 'B그룹 (BMI 23~24.9)'
    case 'C': return 'C그룹 (BMI 23 미만)'
    default: return '미설정'
  }
}

export function getCurrentDayNumber(startDateStr: string): number {
  const start = new Date(startDateStr)
  const today = new Date()
  start.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)
  const diffMs = today.getTime() - start.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1
  return Math.max(1, Math.min(50, diffDays))
}

export function getDayDate(startDateStr: string, dayNumber: number): Date {
  const start = new Date(startDateStr)
  start.setHours(0, 0, 0, 0)
  const date = new Date(start)
  date.setDate(date.getDate() + dayNumber - 1)
  return date
}

export function formatKoreanDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function formatKoreanDateTime(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatWeight(kg: number | null | undefined): string {
  if (kg == null) return '-'
  return `${kg.toFixed(1)}kg`
}

export function addTimestampOverlay(
  imageDataUrl: string,
  certType: 'start' | 'end',
  nickname: string,
  dayNumber: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) { reject(new Error('Canvas not supported')); return }

    const img = new Image()
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      const now = new Date()
      const dateStr = now.toLocaleDateString('ko-KR', {
        year: 'numeric', month: '2-digit', day: '2-digit',
      })
      const timeStr = now.toLocaleTimeString('ko-KR', {
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      })
      const certLabel = certType === 'start' ? '운동 시작' : '운동 종료'
      const scale = img.width / 400

      const overlayH = Math.round(100 * scale)
      const pad = Math.round(14 * scale)
      const fs1 = Math.round(20 * scale)
      const fs2 = Math.round(16 * scale)
      const fs3 = Math.round(14 * scale)

      // 반투명 바
      ctx.fillStyle = 'rgba(0,0,0,0.68)'
      ctx.fillRect(0, img.height - overlayH, img.width, overlayH)

      // 왼쪽 빨간 강조선
      ctx.fillStyle = '#CC2936'
      ctx.fillRect(0, img.height - overlayH, Math.round(5 * scale), overlayH)

      // 1행: 동국제강 헬스업 | N일차 | 인증유형
      ctx.font = `bold ${fs1}px -apple-system, sans-serif`
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(
        `동국제강 헬스업 | ${dayNumber}일차 | ${certLabel}`,
        pad + Math.round(8 * scale),
        img.height - overlayH + pad + fs1
      )

      // 2행: 날짜 시간
      ctx.font = `${fs2}px -apple-system, sans-serif`
      ctx.fillStyle = '#CCCCCC'
      ctx.fillText(
        `${dateStr} ${timeStr}`,
        pad + Math.round(8 * scale),
        img.height - overlayH + pad + fs1 + fs2 + Math.round(6 * scale)
      )

      // 3행: 닉네임
      ctx.font = `${fs3}px -apple-system, sans-serif`
      ctx.fillStyle = '#AAAAAA'
      ctx.fillText(
        `@${nickname}`,
        pad + Math.round(8 * scale),
        img.height - overlayH + pad + fs1 + fs2 + fs3 + Math.round(14 * scale)
      )

      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
    img.onerror = reject
    img.src = imageDataUrl
  })
}

export function dataURLtoBlob(dataURL: string): Blob {
  const [header, data] = dataURL.split(',')
  const mime = header.match(/:(.*?);/)?.[1] ?? 'image/jpeg'
  const binary = atob(data)
  const arr = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i)
  return new Blob([arr], { type: mime })
}

export function exportCSV(rows: Record<string, string | number | boolean | null>[], filename: string) {
  if (rows.length === 0) return
  const headers = Object.keys(rows[0])
  const csvContent = [
    headers.join(','),
    ...rows.map(row =>
      headers.map(h => {
        const val = row[h] ?? ''
        const s = String(val)
        return s.includes(',') || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s
      }).join(',')
    ),
  ].join('\n')
  const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
