'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { StatCard } from '@/components/ui/StatCard'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Building2, Users, CreditCard, Clock } from 'lucide-react'
import { useTranslation } from '@/lib/i18n/client'
import { format } from 'date-fns'
import Link from 'next/link'

interface Business {
  id: string
  name: string
  address: string | null
  billing_type: string
  created_at: string
  employee_count?: number
}

export default function SuperAdminDashboard() {
  const { t } = useTranslation()
  const supabase = createClient()
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [totalEmployees, setTotalEmployees] = useState(0)
  const [recentSignups, setRecentSignups] = useState<Business[]>([])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (!profile || profile.role !== 'super_admin') {
        router.push('/login')
        return
      }

      const { data: bizData } = await supabase
        .from('businesses')
        .select('id, name, address, billing_type, created_at')
        .order('created_at', { ascending: false })

      const { data: empData } = await supabase
        .from('employees')
        .select('id, business_id')

      setTotalEmployees(empData?.length ?? 0)

      const empCountMap: Record<string, number> = {}
      empData?.forEach(e => {
        empCountMap[e.business_id] = (empCountMap[e.business_id] || 0) + 1
      })

      const enriched = (bizData || []).map(b => ({
        ...b,
        employee_count: empCountMap[b.id] || 0
      }))

      setBusinesses(enriched)
      setRecentSignups(enriched.slice(0, 10))
    } catch (e) {
      // Error handling
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const totalBusinesses = businesses.length
  const invoiceBilling = businesses.filter(b => b.billing_type === 'invoice').length

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-4 border-[var(--accent-primary)] border-t-transparent animate-spin" />
          <p className="text-[var(--text-secondary)]">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 animate-fade-in pb-12">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">
          {t('superAdmin.dashboard.title')}
        </h1>
        <p className="text-[var(--text-secondary)]">{t('superAdmin.dashboard.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        <StatCard
          title={t('superAdmin.stats.totalBusinesses')}
          value={totalBusinesses}
          icon={<Building2 size={20} />}
        />
        <StatCard
          title={t('superAdmin.stats.totalEmployees')}
          value={totalEmployees}
          icon={<Users size={20} />}
        />
        <StatCard
          title={t('superAdmin.stats.invoiceBilling')}
          value={invoiceBilling}
          icon={<CreditCard size={20} />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('superAdmin.businesses.title')}</CardTitle>
          <CardDescription>{t('superAdmin.businesses.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          {businesses.length > 0 ? (
            <>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('superAdmin.businesses.table.name')}</TableHead>
                      <TableHead>{t('superAdmin.businesses.table.address')}</TableHead>
                      <TableHead>{t('superAdmin.businesses.table.employees')}</TableHead>
                      <TableHead>{t('superAdmin.businesses.table.billing')}</TableHead>
                      <TableHead>{t('superAdmin.businesses.table.created')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {businesses.map((biz) => (
                      <TableRow key={biz.id} className="cursor-pointer hover:bg-[var(--bg-secondary)]">
                        <TableCell className="font-medium">
                          <Link
                            href={'/superadmin/businesses/' + biz.id}
                            className="text-[var(--accent-primary)] hover:underline"
                          >
                            {biz.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-[var(--text-secondary)]">
                          {biz.address || '\u2014'}
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1.5">
                            <Users size={14} className="text-[var(--text-secondary)]" />
                            {biz.employee_count}
                          </span>
                        </TableCell>
                        <TableCell>
                          {biz.billing_type === 'invoice' ? (
                            <Badge variant="success">Invoice</Badge>
                          ) : (
                            <Badge variant="default">{biz.billing_type}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-[var(--text-secondary)] text-sm">
                          {format(new Date(biz.created_at), 'MMM d, yyyy')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="md:hidden space-y-3">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="p-4 border border-[var(--border-color)] rounded-lg hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                    onClick={() => router.push('/superadmin/businesses/' + biz.id)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{biz.name}</div>
                        <div className="text-sm text-[var(--text-secondary)]">{biz.address || '\u2014'}</div>
                      </div>
                      {biz.billing_type === 'invoice' ? (
                        <Badge variant="success">Invoice</Badge>
                      ) : (
                        <Badge variant="default">{biz.billing_type}</Badge>
                      )}
                    </div>
                    <div className="flex gap-3 mt-3 text-sm text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1">
                        <Users size={14} />
                        {biz.employee_count}
                      </span>
                      <span>{format(new Date(biz.created_at), 'MMM d, yyyy')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-lg">
              {t('superAdmin.businesses.empty')}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock size={18} />
            {t('superAdmin.recentSignups.title')}
          </CardTitle>
          <CardDescription>{t('superAdmin.recentSignups.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          {recentSignups.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recentSignups.map((biz, idx) => (
                <div
                  key={biz.id}
                  className="flex items-center justify-between p-3 border border-[var(--border-color)] rounded-lg hover:bg-[var(--bg-secondary)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-[var(--accent-light)] text-[var(--accent-primary)] flex items-center justify-center text-sm font-bold shrink-0">
                      {idx + 1}
                    </span>
                    <div>
                      <Link
                        href={'/superadmin/businesses/' + biz.id}
                        className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                      >
                        {biz.name}
                      </Link>
                      <p className="text-xs text-[var(--text-secondary)]">{biz.address || '\u2014'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {biz.billing_type === 'invoice' ? (
                      <Badge variant="success">Invoice</Badge>
                    ) : (
                      <Badge variant="default">{biz.billing_type}</Badge>
                    )}
                    <span className="text-xs text-[var(--text-secondary)]">
                      {format(new Date(biz.created_at), 'MMM d, yyyy')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-[var(--text-secondary)]">
              {t('superAdmin.recentSignups.empty')}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
