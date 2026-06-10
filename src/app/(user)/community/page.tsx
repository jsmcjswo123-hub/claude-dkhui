'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { WorkoutCertification } from '@/types'

const PAGE_SIZE = 12

export default function CommunityPage() {
  const supabase = createClient()
  const [posts, setPosts] = useState<WorkoutCertification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [filter, setFilter] = useState<'all' | 'start' | 'end'>('all')
  const observerRef = useRef<IntersectionObserver | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const offsetRef = useRef(0)

  const fetchPosts = useCallback(async (reset = false) => {
    if (reset) {
      setLoading(true)
      offsetRef.current = 0
      setPosts([])
      setHasMore(true)
    } else {
      setLoadingMore(true)
    }

    let query = supabase
      .from('workout_certifications')
      .select('*, profiles(nickname, profile_image_url, bmi_group)')
      .eq('is_hidden', false)
      .order('certified_at', { ascending: false })
      .range(offsetRef.current, offsetRef.current + PAGE_SIZE - 1)

    if (filter !== 'all') query = query.eq('cert_type', filter)

    const { data } = await query

    if (data) {
      if (reset) {
        setPosts(data)
      } else {
        setPosts(prev => [...prev, ...data])
      }
      offsetRef.current += data.length
      setHasMore(data.length === PAGE_SIZE)
    }

    setLoading(false)
    setLoadingMore(false)
  }, [supabase, filter])

  useEffect(() => { fetchPosts(true) }, [filter, fetchPosts])

  // 무한 스크롤
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect()
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore && !loadingMore) {
        fetchPosts(false)
      }
    }, { threshold: 0.1 })
    if (bottomRef.current) observerRef.current.observe(bottomRef.current)
    return () => observerRef.current?.disconnect()
  }, [hasMore, loadingMore, fetchPosts])

  const groupBadgeClass = (group: string | null | undefined) => {
    if (group === 'A') return 'badge-group-a'
    if (group === 'B') return 'badge-group-b'
    return 'badge-group-c'
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white px-5 pt-14 pb-3 border-b border-gray-100 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900 mb-3">커뮤니티</h1>
        {/* 필터 */}
        <div className="flex gap-2">
          {(['all', 'start', 'end'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === f
                  ? f === 'end' ? 'bg-brand-red text-white' : 'bg-brand-blue text-white'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              {f === 'all' ? '전체' : f === 'start' ? '시작 인증' : '종료 인증'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-3 border-brand-blue border-t-transparent rounded-full animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="w-12 h-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
          </svg>
          <p className="text-sm">아직 인증 사진이 없습니다.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-0.5 p-0.5">
          {posts.map(post => (
            <div key={post.id} className="relative aspect-square bg-gray-100 overflow-hidden">
              <img
                src={post.image_url}
                alt="인증 사진"
                className="w-full h-full object-cover"
                loading="lazy"
              />
              {/* 오버레이 */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                <div className="flex items-center gap-1.5">
                  {post.profiles?.profile_image_url ? (
                    <img
                      src={post.profiles.profile_image_url}
                      alt=""
                      className="w-5 h-5 rounded-full object-cover border border-white/50"
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-brand-blue/60 flex items-center justify-center">
                      <span className="text-[8px] text-white font-bold">
                        {post.profiles?.nickname?.[0] ?? '?'}
                      </span>
                    </div>
                  )}
                  <span className="text-white text-[10px] font-medium truncate flex-1">
                    {post.profiles?.nickname ?? ''}
                  </span>
                </div>
              </div>
              {/* 상단 배지 */}
              <div className="absolute top-2 left-2 flex gap-1">
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                  post.cert_type === 'start'
                    ? 'bg-brand-blue text-white'
                    : 'bg-brand-red text-white'
                }`}>
                  {post.cert_type === 'start' ? '시작' : '종료'}
                </span>
                {post.profiles?.bmi_group && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                    groupBadgeClass(post.profiles.bmi_group)
                  }`}>
                    {post.profiles.bmi_group}
                  </span>
                )}
              </div>
              {/* 일차 표시 */}
              <div className="absolute top-2 right-2">
                <span className="text-[9px] font-bold bg-black/50 text-white px-1.5 py-0.5 rounded-full">
                  {post.day_number}일
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {loadingMore && (
        <div className="flex justify-center py-6">
          <div className="w-6 h-6 border-2 border-brand-blue border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      <div ref={bottomRef} className="h-4" />
    </div>
  )
}
