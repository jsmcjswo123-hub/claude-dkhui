export type UserRole = 'user' | 'admin'
export type BMIGroup = 'A' | 'B' | 'C'
export type CertType = 'start' | 'end'

export interface Profile {
  id: string
  email: string
  nickname: string | null
  profile_image_url: string | null
  role: UserRole
  bmi_group: BMIGroup | null
  height: number | null
  start_weight: number | null
  current_weight: number | null
  is_setup_complete: boolean
  created_at: string
  updated_at: string
}

export interface WorkoutCertification {
  id: string
  user_id: string
  day_number: number
  cert_type: CertType
  image_url: string
  certified_at: string
  is_hidden: boolean
  created_at: string
  profiles?: Pick<Profile, 'nickname' | 'profile_image_url' | 'bmi_group'>
}

export interface WeightRecord {
  id: string
  user_id: string
  weight: number
  recorded_date: string
  created_at: string
}

export interface ChallengeConfig {
  id: number
  name: string
  start_date: string
  total_days: number
  donation_per_kg: number
}

export interface UserCertSummary {
  id: string
  nickname: string | null
  email: string
  bmi_group: BMIGroup | null
  profile_image_url: string | null
  start_weight: number | null
  current_weight: number | null
  started_days: number
  completed_days: number
  certified_today: boolean
  weight_loss_kg: number
  weight_loss_pct: number
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at'>
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>
      }
      workout_certifications: {
        Row: WorkoutCertification
        Insert: Omit<WorkoutCertification, 'id' | 'created_at' | 'profiles'>
        Update: Partial<Pick<WorkoutCertification, 'is_hidden'>>
      }
      weight_records: {
        Row: WeightRecord
        Insert: Omit<WeightRecord, 'id' | 'created_at'>
        Update: Partial<Pick<WeightRecord, 'weight'>>
      }
      challenge_config: {
        Row: ChallengeConfig
        Insert: Omit<ChallengeConfig, 'id'>
        Update: Partial<Omit<ChallengeConfig, 'id'>>
      }
    }
    Views: {
      user_cert_summary: {
        Row: UserCertSummary
      }
    }
  }
}
