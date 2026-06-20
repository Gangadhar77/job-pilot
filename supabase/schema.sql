-- ============================================
-- JOBPILOT - Complete Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- ============================================
create table profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  email text,
  phone text,
  location text,
  linkedin_url text,
  portfolio_url text,
  target_role text,
  target_location text default 'USA',
  years_experience int default 0,
  visa_sponsorship_required boolean default false,
  job_type_preference text[] default array['fulltime'],
  work_mode_preference text[] default array['hybrid','remote','onsite'],
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- RESUMES
-- ============================================
create table resumes (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade,
  version int default 1,
  label text, -- e.g. "Ghani.AIEngineer-NVIDIA-v3"
  file_url text, -- Supabase storage URL
  file_name text,
  raw_text text, -- extracted text from PDF
  parsed_data jsonb, -- structured data from Extracta.ai
  is_base boolean default false, -- is this the master resume?
  ats_score int, -- 0-100
  created_at timestamptz default now()
);

-- ============================================
-- JOB LISTINGS (cached from JSearch)
-- ============================================
create table job_listings (
  id uuid default uuid_generate_v4() primary key,
  external_id text unique, -- JSearch job_id
  title text not null,
  company text not null,
  location text,
  job_type text, -- fulltime, parttime, contract
  work_mode text, -- remote, hybrid, onsite
  salary_min int,
  salary_max int,
  salary_currency text default 'USD',
  description text,
  requirements text[],
  skills_required text[],
  experience_required text,
  visa_sponsorship boolean default false,
  apply_url text,
  source text, -- 'jsearch', 'linkedin', 'indeed'
  posted_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz default now()
);

-- ============================================
-- TAILORED RESUMES (per job application)
-- ============================================
create table tailored_resumes (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade,
  base_resume_id uuid references resumes(id),
  job_listing_id uuid references job_listings(id),
  tailored_text text, -- AI-tailored resume content
  file_url text, -- generated PDF URL
  file_name text, -- e.g. Ghani.AIEngineer-NVIDIA-20260606.pdf
  ats_score_before int,
  ats_score_after int,
  keywords_added text[],
  cover_letter text,
  metadata_injected boolean default false,
  created_at timestamptz default now()
);

-- ============================================
-- JOB APPLICATIONS (tracker)
-- ============================================
create table job_applications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade,
  job_listing_id uuid references job_listings(id),
  tailored_resume_id uuid references tailored_resumes(id),
  status text default 'saved' check (status in (
    'saved', 'applied', 'screening', 'interview', 'offer', 'rejected', 'withdrawn'
  )),
  applied_at timestamptz,
  company text,
  title text,
  notes text,
  follow_up_sent boolean default false,
  follow_up_date timestamptz,
  interview_prep_generated boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- INTERVIEW PREP (per application)
-- ============================================
create table interview_prep (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade,
  application_id uuid references job_applications(id) on delete cascade,
  questions jsonb, -- array of {question, type, tip}
  created_at timestamptz default now()
);

-- ============================================
-- SKILLS GAP TRACKING
-- ============================================
create table skills_gap (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade,
  skill text not null,
  frequency int default 1, -- how many JDs mentioned this
  in_resume boolean default false,
  updated_at timestamptz default now()
);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table profiles enable row level security;
alter table resumes enable row level security;
alter table job_listings enable row level security;
alter table tailored_resumes enable row level security;
alter table job_applications enable row level security;
alter table interview_prep enable row level security;
alter table skills_gap enable row level security;

-- Profiles: users can only see/edit their own
create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);

-- Resumes
create policy "Users manage own resumes" on resumes for all using (auth.uid() = user_id);

-- Job listings: anyone can read (public data)
create policy "Anyone can read job listings" on job_listings for select using (true);
create policy "Service can insert job listings" on job_listings for insert with check (true);

-- Tailored resumes
create policy "Users manage own tailored resumes" on tailored_resumes for all using (auth.uid() = user_id);

-- Applications
create policy "Users manage own applications" on job_applications for all using (auth.uid() = user_id);

-- Interview prep
create policy "Users manage own interview prep" on interview_prep for all using (auth.uid() = user_id);

-- Skills gap
create policy "Users manage own skills gap" on skills_gap for all using (auth.uid() = user_id);

-- ============================================
-- STORAGE BUCKETS (run separately in Supabase dashboard)
-- ============================================
-- Create bucket named: resumes (private)
-- Create bucket named: tailored-resumes (private)

-- ============================================
-- TRIGGER: auto-create profile on signup
-- ============================================
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
