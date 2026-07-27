// Run with: npx tsx scripts/seed-test-data.ts

import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  throw new Error('Missing Supabase environment variables. Please check .env.local')
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const password = 'test123456'
const testBusinessName = 'Test Företaget AB'
const testBusinessAddress = 'Sergels Torg, Stockholm'

const testEmails = [
  'admin@geotime.se',
  'foretag@geotime.se',
  'anstalld@geotime.se',
  'admin@test.geotime',
  'admin2@test.geotime',
  'employee1@test.geotime',
  'employee2@test.geotime',
  'employee3@test.geotime',
  'employee4@test.geotime',
  'employee5@test.geotime',
]

async function deleteAuthUser(email: string) {
  const { data, error } = await supabase.auth.admin.listUsers()
  if (error) throw error

  const user = data.users.find((candidate) => candidate.email === email)
  if (!user) return

  const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id)
  if (deleteError) throw deleteError
}

async function createAuthUser(email: string, role: string, businessId?: string, fullName?: string) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      role,
      business_id: businessId,
      full_name: fullName,
    },
  })
  if (error) throw error
  return data.user.id
}

async function clearTestData() {
  const [{ data: profiles, error: profilesError }, { data: employees, error: employeesError }, { data: businesses, error: businessesError }] = await Promise.all([
    supabase.from('profiles').select('business_id').in('email', testEmails),
    supabase.from('employees').select('business_id').in('email', testEmails),
    supabase
      .from('businesses')
      .select('id')
      .eq('name', testBusinessName)
      .eq('address', testBusinessAddress),
  ])

  if (profilesError) throw profilesError
  if (employeesError) throw employeesError
  if (businessesError) throw businessesError

  const businessIds = [...new Set([
    ...(profiles ?? []).map((profile) => profile.business_id).filter(Boolean),
    ...(employees ?? []).map((employee) => employee.business_id).filter(Boolean),
    ...(businesses ?? []).map((business) => business.id),
  ])]

  if (businessIds.length > 0) {
    const { error: sessionsError } = await supabase.from('time_sessions').delete().in('business_id', businessIds)
    if (sessionsError) throw sessionsError

    const { error: invitesError } = await supabase.from('invite_codes').delete().in('business_id', businessIds)
    if (invitesError) throw invitesError
  }

  const { error: employeesDeleteError } = await supabase.from('employees').delete().in('email', testEmails)
  if (employeesDeleteError) throw employeesDeleteError

  const { error: profilesDeleteError } = await supabase.from('profiles').delete().in('email', testEmails)
  if (profilesDeleteError) throw profilesDeleteError

  if (businessIds.length > 0) {
    const { error: businessesDeleteError } = await supabase.from('businesses').delete().in('id', businessIds)
    if (businessesDeleteError) throw businessesDeleteError
  }

  for (const email of testEmails) {
    await deleteAuthUser(email)
  }
}

async function seed() {
  await clearTestData()

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .insert({
      name: testBusinessName,
      address: testBusinessAddress,
      latitude: 59.3349,
      longitude: 18.0599,
      work_radius_meters: 300,
      subscription_status: 'active',
    })
    .select('id')
    .single()
  if (businessError) throw businessError
  if (!business) throw new Error('Failed to create test business.')

  const superAdminId = await createAuthUser('admin@geotime.se', 'super_admin', undefined, 'Super Admin')
  const ownerId = await createAuthUser('foretag@geotime.se', 'admin', business.id, 'Företagsägare')
  const employeeId = await createAuthUser('anstalld@geotime.se', 'employee', business.id, 'Anställd')

  const { error: profilesError } = await supabase.from('profiles').insert([
    {
      id: superAdminId,
      email: 'admin@geotime.se',
      full_name: 'Super Admin',
      role: 'super_admin',
      language: 'sv',
    },
    {
      id: ownerId,
      email: 'foretag@geotime.se',
      full_name: 'Företagsägare',
      role: 'admin',
      business_id: business.id,
      language: 'sv',
    },
    {
      id: employeeId,
      email: 'anstalld@geotime.se',
      full_name: 'Anställd',
      role: 'employee',
      business_id: business.id,
      language: 'sv',
    },
  ])
  if (profilesError) throw profilesError

  const { error: employeeError } = await supabase.from('employees').insert({
    id: employeeId,
    business_id: business.id,
    email: 'anstalld@geotime.se',
    full_name: 'Anställd',
    hourly_wage: 150,
    is_active: true,
  })
  if (employeeError) throw employeeError

  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 30)
  const { error: inviteError } = await supabase.from('invite_codes').insert({
    business_id: business.id,
    code: 'GEO-TEST-123',
    expires_at: expiresAt.toISOString(),
    used: false,
  })
  if (inviteError) throw inviteError

  const now = new Date()
  const yesterdayClockIn = new Date(now)
  yesterdayClockIn.setDate(yesterdayClockIn.getDate() - 1)
  yesterdayClockIn.setHours(8, 0, 0, 0)
  const yesterdayClockOut = new Date(yesterdayClockIn)
  yesterdayClockOut.setHours(16, 0, 0, 0)

  const threeDaysAgoClockIn = new Date(now)
  threeDaysAgoClockIn.setDate(threeDaysAgoClockIn.getDate() - 3)
  threeDaysAgoClockIn.setHours(9, 0, 0, 0)
  const threeDaysAgoClockOut = new Date(threeDaysAgoClockIn)
  threeDaysAgoClockOut.setHours(15, 30, 0, 0)

  const { error: sessionsError } = await supabase.from('time_sessions').insert([
    {
      employee_id: employeeId,
      business_id: business.id,
      clock_in: yesterdayClockIn.toISOString(),
      clock_out: yesterdayClockOut.toISOString(),
      duration_minutes: 480,
      earnings: 1200,
    },
    {
      employee_id: employeeId,
      business_id: business.id,
      clock_in: threeDaysAgoClockIn.toISOString(),
      clock_out: threeDaysAgoClockOut.toISOString(),
      duration_minutes: 390,
      earnings: 975,
    },
  ])
  if (sessionsError) throw sessionsError

  console.log('=== GEOtime TESTKONTON ===')
  console.log('Super Admin: admin@geotime.se / test123456 → /superadmin')
  console.log('Företagsägare: foretag@geotime.se / test123456 → /admin')
  console.log('Anställd: anstalld@geotime.se / test123456 → /dashboard')
}

seed().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
