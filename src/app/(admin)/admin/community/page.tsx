'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { WorkoutCertification } from '@/types'

export default function AdminCommunityPage() {
  const supabase = createClient()
  const [posts, setPosts] = useState<WorkoutCertification[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'visible' | 'hidden'>('all')
  const [updating, setUpdating] = useState<string | null>(null)

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('workout_certifications')
      .select('*, profiles(nickname, profile_image_url, bmi_group)')
      .order('certified_at', { ascending: false })
      .limit(100)
    setPosts(data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { fetchPosts() }, [fetchPosts])

  async function toggleHidden(post: WorkoutCertification) {
    setUpdating(post.id)
    const { error } = await supabase
      .from('workout_certifications')
      .update({ is_hidden: !post.is_hidden })
      .eq('id', post.id)

    if (!error) {
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, is_hidden: !p.is_hidden } : p))
    }
    setUpdating(null)
  }

  const filtered = posts.filter(p => {
    if (filter === 'visible') return !p.is_hidden
    if (filter === 'hidden') return p.is_hidden
    return true
  })

  const hiddenCount = posts.filter(p => p.is_hidden).length

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-brand-blue px-5 pt-14 pb-5 text-white">
        <h1 className="text-xl font-bold mb-1">커뮤니티 관리</h1>
        <p className="text-blue-200 text-sm">
          전체 {posts.length}건 · 숨김 {hiddenCount}건
        </p>
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* 필터 */}
        <div className="flex gap-2">
          {(['all', 'visible', 'hidden'] as const).map(f => (
            <button key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === f ? 'bg-brand-blue text-white' : 'bg-white text-gray-500 border border-gray-200'
              }`}>
              {f === 'all' ? `전체 (${posts.length})` :
               f === 'visible' ? `공개 (${posts.length - hiddenCount})` :
               `숨김 (${hiddenCount})`}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(post => (
              <div key={post.id} className={`card flex gap-3 transition-all ${post.is_hidden ? 'opacity-60' : ''}`}>
                {/* 썸네일 */}
                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                  <img
                    src={post.image_url}
                    alt="인증 사진"
                    className={`w-full h-full object-cover ${post.is_hidden ? 'grayscale' : ''}`}
                  />
                  {post.is_hidden && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* 정보 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    {post.profiles?.profile_image_url ? (
                      <img src={post.profiles.profile_image_url} alt="" className="w-5 h-5 rounded-full object-cover" />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-gray-300 flex items-center justify-center">
                        <span className="text-[8px] font-bold text-gray-600">{post.profiles?.nickname?.[0] ?? '?'}</span>
                      </div>
                    )}
                    <span className="text-sm font-semibold text-gray-900 truncate">
                      {post.profiles?.nickname ?? '-'}
                    </span>
                    {post.profiles?.bmi_group && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                        post.profiles.bmi_group === 'A' ? 'badge-group-a' :
                        post.profiles.bmi_group === 'B' ? 'badge-group-b' : 'badge-group-c'
                      }`}>{post.profiles.bmi_group}</span>
                    )}
                  </div>
                  <div className="flex gap-2 text-xs text-gray-500 mb-2">
                    <span className={`font-semibold ${post.cert_type === 'start' ? 'text-brand-blue' : 'text-brand-red'}`}>
                      {post.cert_type === 'start' ? '시작 인증' : '종료 인증'}
                    </span>
                    <span>·</span>
                    <span>{post.day_number}일차</span>
                    <span>·</span>
                    <span>
                      {new Date(post.certified_at).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>

                  {/* 숨김 토글 버튼 */}
                  <button
                    onClick={() => toggleHidden(post)}
                    disabled={updating === post.id}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                      post.is_hidden
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-brand-red'
                    }`}
                  >
                    {updating === post.id ? (
                      <span className="inline-block w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                    ) : post.is_hidden ? (
                      <>
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        공개 복원
                      </>
                    ) : (
                      <>
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                        </svg>
                        숨김 처리
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="text-center py-10 text-gray-400 text-sm">
                인증 게시물이 없습니다.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
