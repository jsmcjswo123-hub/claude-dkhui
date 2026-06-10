-- =============================================================
-- 동국제강 헬스업 - Supabase Schema
-- Supabase Dashboard > SQL Editor 에서 순서대로 실행하세요.
-- =============================================================

-- UUID 확장
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================
-- 1. 챌린지 설정 (단일 행 테이블)
-- =============================================================
CREATE TABLE public.challenge_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  name TEXT NOT NULL DEFAULT '동국제강 헬스업 챌린지',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_days INTEGER NOT NULL DEFAULT 50,
  donation_per_kg INTEGER NOT NULL DEFAULT 10000,
  CONSTRAINT single_config CHECK (id = 1)
);

-- 기본 설정 삽입 (시작일은 실제 챌린지 시작일로 변경)
INSERT INTO public.challenge_config (id, name, start_date, total_days, donation_per_kg)
VALUES (1, '동국제강 헬스업 챌린지', '2026-06-01', 50, 10000)
ON CONFLICT (id) DO NOTHING;

-- =============================================================
-- 2. 사용자 프로필 (auth.users 확장)
-- =============================================================
CREATE TABLE public.profiles (
  id            UUID        REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email         TEXT        NOT NULL,
  nickname      TEXT        UNIQUE,
  profile_image_url TEXT,
  role          TEXT        NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  bmi_group     TEXT        CHECK (bmi_group IN ('A', 'B', 'C')),
  height        DECIMAL(5,2),           -- cm
  start_weight  DECIMAL(5,2),           -- kg (챌린지 시작 체중)
  current_weight DECIMAL(5,2),          -- kg (최근 측정 체중)
  is_setup_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS 활성화
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "인증된 사용자는 모든 프로필 조회 가능"
  ON public.profiles FOR SELECT
  TO authenticated USING (TRUE);

CREATE POLICY "자신의 프로필만 삽입 가능"
  ON public.profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

CREATE POLICY "자신의 프로필만 수정 가능"
  ON public.profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id);

CREATE POLICY "관리자는 모든 프로필 수정 가능"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- =============================================================
-- 3. 운동 인증
-- =============================================================
CREATE TABLE public.workout_certifications (
  id            UUID        DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day_number    INTEGER     NOT NULL CHECK (day_number BETWEEN 1 AND 50),
  cert_type     TEXT        NOT NULL CHECK (cert_type IN ('start', 'end')),
  image_url     TEXT        NOT NULL,
  certified_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_hidden     BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_cert UNIQUE (user_id, day_number, cert_type)
);

CREATE INDEX idx_workout_certs_user_id  ON public.workout_certifications(user_id);
CREATE INDEX idx_workout_certs_day      ON public.workout_certifications(day_number);
CREATE INDEX idx_workout_certs_created  ON public.workout_certifications(created_at DESC);
CREATE INDEX idx_workout_certs_visible  ON public.workout_certifications(is_hidden, created_at DESC);

ALTER TABLE public.workout_certifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "숨겨지지 않은 인증은 모두 조회 가능"
  ON public.workout_certifications FOR SELECT
  TO authenticated
  USING (
    is_hidden = FALSE
    OR user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "자신의 인증만 등록 가능"
  ON public.workout_certifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "관리자만 인증 수정(숨김 처리) 가능"
  ON public.workout_certifications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- =============================================================
-- 4. 체중 기록
-- =============================================================
CREATE TABLE public.weight_records (
  id            UUID        DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weight        DECIMAL(5,2) NOT NULL,
  recorded_date DATE        NOT NULL DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_weight_per_day UNIQUE (user_id, recorded_date)
);

ALTER TABLE public.weight_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "인증된 사용자는 모든 체중 조회 가능"
  ON public.weight_records FOR SELECT
  TO authenticated USING (TRUE);

CREATE POLICY "자신의 체중 기록만 관리 가능"
  ON public.weight_records FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- =============================================================
-- 5. 함수 & 트리거
-- =============================================================

-- updated_at 자동 갱신
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 회원가입 시 프로필 자동 생성
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================
-- 6. Storage 버킷 (Supabase Dashboard > Storage 에서도 가능)
-- =============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'workout-photos', 'workout-photos', TRUE,
  10485760,  -- 10MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-photos', 'profile-photos', TRUE,
  5242880,   -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- workout-photos 정책
CREATE POLICY "운동 사진 전체 공개 조회"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'workout-photos');

CREATE POLICY "본인 폴더에만 운동 사진 업로드"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'workout-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "본인 운동 사진 삭제"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'workout-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- profile-photos 정책
CREATE POLICY "프로필 사진 전체 공개 조회"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'profile-photos');

CREATE POLICY "본인 폴더에만 프로필 사진 업로드"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "본인 프로필 사진 수정"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================
-- 7. 집계 뷰 (관리자/랭킹용)
-- =============================================================

CREATE OR REPLACE VIEW public.user_cert_summary AS
SELECT
  p.id,
  p.nickname,
  p.email,
  p.bmi_group,
  p.profile_image_url,
  p.start_weight,
  p.current_weight,
  COUNT(DISTINCT wc.day_number) FILTER (
    WHERE wc.cert_type = 'start' AND wc.is_hidden = FALSE
  ) AS started_days,
  COUNT(DISTINCT wc.day_number) FILTER (
    WHERE wc.cert_type = 'end' AND wc.is_hidden = FALSE
  ) AS completed_days,
  BOOL_OR(
    DATE(wc.certified_at AT TIME ZONE 'Asia/Seoul') = (NOW() AT TIME ZONE 'Asia/Seoul')::date
    AND wc.is_hidden = FALSE
  ) AS certified_today,
  COALESCE(p.start_weight, 0) - COALESCE(p.current_weight, COALESCE(p.start_weight, 0)) AS weight_loss_kg,
  CASE
    WHEN COALESCE(p.start_weight, 0) > 0
    THEN ROUND(
      ((COALESCE(p.start_weight, 0) - COALESCE(p.current_weight, COALESCE(p.start_weight, 0)))
        / COALESCE(p.start_weight, 1) * 100)::NUMERIC, 2
    )
    ELSE 0
  END AS weight_loss_pct
FROM public.profiles p
LEFT JOIN public.workout_certifications wc ON p.id = wc.user_id
WHERE p.role = 'user'
GROUP BY
  p.id, p.nickname, p.email, p.bmi_group,
  p.profile_image_url, p.start_weight, p.current_weight;

-- =============================================================
-- 8. 초기 관리자 계정 role 설정 (회원가입 후 수동 실행)
-- =============================================================
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@dongkuk.com';
